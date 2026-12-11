// Étape de construction sur Vercel : applique les migrations, puis crée le premier compte d'administration
// si aucun n'existe encore (ADMIN_TELEPHONE + ADMIN_MOT_DE_PASSE_INITIAL). Sans base configurée, ne fait rien.

if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_POOLED && !process.env.POSTGRES_URL) {
  console.log('Aucune base de données configurée : migrations ignorées.');
  process.exit(0);
}
// Les migrations passent de préférence par une connexion directe (sans pooler)
const direct = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING;
if (direct) process.env.DATABASE_URL_POOLED = direct;

// Base dédiée (AB_BASE_NOM) : créée au besoin sur le même serveur, depuis la base fournie
const nomBase = process.env.AB_BASE_NOM;
if (nomBase) {
  const { NOM_BASE_VALIDE } = await import('./config.js');
  if (!NOM_BASE_VALIDE.test(nomBase)) {
    console.error('AB_BASE_NOM invalide : lettres minuscules, chiffres et _ uniquement.');
    process.exit(1);
  }
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: direct || process.env.DATABASE_URL || process.env.POSTGRES_URL });
  try {
    await client.connect();
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [nomBase]);
    if (rowCount === 0) {
      await client.query(`CREATE DATABASE "${nomBase}"`);
      console.log(`Base dédiée « ${nomBase} » créée.`);
    }
    // Nettoyage : table de suivi laissée vide par une première tentative dans la base partagée.
    // Supprimée seulement si elle a exactement nos colonnes et aucune ligne.
    const { rows: cols } = await client.query(`SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'schema_migrations' ORDER BY column_name`);
    if (cols.map((c) => c.column_name).join(',') === 'appliquee_at,empreinte,nom') {
      const { rows: [{ n }] } = await client.query('SELECT count(*)::int AS n FROM public.schema_migrations');
      if (n === 0) await client.query('DROP TABLE public.schema_migrations');
    }
  } catch (e) {
    console.error('Création de la base dédiée en échec :', e.message);
    process.exit(1);
  } finally { await client.end().catch(() => {}); }
}

// Imports après le choix de la connexion : la configuration est lue au chargement des modules
const { query, fermer } = await import('./db.js');
const { migrer } = await import('./migrer.js');
const { hacher, politique } = await import('./lib/mots-de-passe.js');
const { normaliserTelephone, telephoneLisible } = await import('./lib/outils.js');

try {
  await migrer();
  console.log('Base de données à jour.');
  const { rows: [{ n }] } = await query(`SELECT count(*) AS n FROM utilisateurs WHERE role = 'admin'`);
  const tel = normaliserTelephone(process.env.ADMIN_TELEPHONE || '');
  const mdp = process.env.ADMIN_MOT_DE_PASSE_INITIAL || '';
  if (n > 0) console.log('Compte d’administration déjà présent.');
  else if (!tel || politique(mdp)) console.log('Aucun administrateur : renseignez ADMIN_TELEPHONE et ADMIN_MOT_DE_PASSE_INITIAL puis redéployez.');
  else {
    await query(`INSERT INTO utilisateurs (role, prenom, nom, telephone, mot_de_passe_hash) VALUES ('admin', $1, $2, $3, $4)`,
      [process.env.ADMIN_PRENOM || 'Direction', process.env.ADMIN_NOM || 'allbusiness224', tel, await hacher(mdp)]);
    console.log(`Compte d’administration créé pour ${telephoneLisible(tel)}. Changez son mot de passe après la première connexion.`);
  }
  // Administrateur supplémentaire (ADMIN2_*) : créé une seule fois s'il n'existe aucun compte avec ce numéro.
  // Un compte déjà présent n'est jamais modifié (mot de passe, rôle), même si les variables changent.
  const tel2 = normaliserTelephone(process.env.ADMIN2_TELEPHONE || '');
  if (tel2) {
    const mdp2 = process.env.ADMIN2_MOT_DE_PASSE_INITIAL || '';
    const email2 = (process.env.ADMIN2_EMAIL || '').trim().toLowerCase() || null;
    const { rowCount: existe } = await query('SELECT 1 FROM utilisateurs WHERE telephone = $1 OR (email IS NOT NULL AND email = $2)', [tel2, email2]);
    if (existe) console.log(`Compte ${telephoneLisible(tel2)} déjà présent : rien à faire.`);
    else if (politique(mdp2)) console.log('ADMIN2_MOT_DE_PASSE_INITIAL absent ou trop faible : administrateur supplémentaire non créé.');
    else {
      await query(`INSERT INTO utilisateurs (role, prenom, nom, telephone, email, mot_de_passe_hash) VALUES ('admin', $1, $2, $3, $4, $5)`,
        [process.env.ADMIN2_PRENOM || 'Administration', process.env.ADMIN2_NOM || 'allbusiness224', tel2, email2, await hacher(mdp2)]);
      console.log(`Administrateur supplémentaire créé pour ${telephoneLisible(tel2)}. Changez son mot de passe après la première connexion.`);
    }
  }
  // Flotte d'exemple sur le site en ligne : chargée une seule fois quand AB_FLOTTE_DEMO=1 (sans comptes ni réservations).
  // La marque enregistrée empêche de recréer au déploiement suivant les véhicules supprimés entre-temps.
  if (process.env.AB_FLOTTE_DEMO === '1') {
    const { rowCount: dejaFaite } = await query(`SELECT 1 FROM parametres WHERE cle = 'interne.flotte_demo'`);
    if (dejaFaite) console.log('Flotte de démonstration déjà chargée une fois : rien à faire.');
    else {
      const { insererFlotte } = await import('./demo.js');
      const { transaction } = await import('./db.js');
      const n = await transaction(async (c) => {
        const ajoutes = await insererFlotte(c, { agenceUnique: 'lambanyi' });
        await c.query(`INSERT INTO parametres (cle, valeur) VALUES ('interne.flotte_demo', now()::text)`);
        return ajoutes;
      });
      console.log(`Flotte de démonstration : ${n} véhicules ajoutés à l’agence de Lambanyi.`);
    }
    const { rowCount: photosFaites } = await query(`SELECT 1 FROM parametres WHERE cle = 'interne.photos_demo'`);
    if (!photosFaites) {
      const { appliquerPhotosDemo } = await import('./demo.js');
      const { transaction } = await import('./db.js');
      const n = await transaction(async (c) => {
        const mises = await appliquerPhotosDemo(c);
        await c.query(`INSERT INTO parametres (cle, valeur) VALUES ('interne.photos_demo', now()::text)`);
        return mises;
      });
      console.log(`Photos de démonstration : ${n} véhicules illustrés.`);
    }
  }
} catch (e) {
  console.error('Préparation de la base en échec :', e.message);
  process.exitCode = 1;
} finally { await fermer(); }
