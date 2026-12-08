// Crée (ou réinitialise) un compte d'administration. Le mot de passe provisoire est affiché une seule fois.
// Usage : npm run admin:creer -- --telephone 620000000 --prenom Mamadou --nom Diallo [--email x@y.gn] [--reinitialiser]
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { query, fermer } from './db.js';
import { hacher } from './lib/mots-de-passe.js';
import { normaliserTelephone, telephoneLisible } from './lib/outils.js';

const { values: a } = parseArgs({ options: { telephone: { type: 'string' }, prenom: { type: 'string' }, nom: { type: 'string' }, email: { type: 'string' }, reinitialiser: { type: 'boolean' } } });
try {
  const tel = normaliserTelephone(a.telephone);
  if (!tel) throw new Error('--telephone : numéro guinéen attendu (ex. 620000000)');
  const mdp = randomBytes(9).toString('base64url') + '7';
  const hash = await hacher(mdp);
  if (a.reinitialiser) {
    const { rowCount } = await query(`UPDATE utilisateurs SET mot_de_passe_hash = $2 WHERE telephone = $1 AND role = 'admin'`, [tel, hash]);
    if (!rowCount) throw new Error('Aucun administrateur avec ce numéro.');
    await query(`DELETE FROM sessions WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE telephone = $1)`, [tel]);
  } else {
    if (!a.prenom || !a.nom) throw new Error('--prenom et --nom sont obligatoires');
    await query(`INSERT INTO utilisateurs (role, prenom, nom, telephone, email, mot_de_passe_hash) VALUES ('admin',$1,$2,$3,$4,$5)`,
      [a.prenom, a.nom, tel, a.email?.toLowerCase() || null, hash]);
  }
  console.log(`\nCompte d'administration ${a.reinitialiser ? 'réinitialisé' : 'créé'}.\n  Identifiant : ${telephoneLisible(tel)}\n  Mot de passe provisoire : ${mdp}\n\nConnectez-vous puis changez ce mot de passe (page « Mon compte »). Il ne sera plus affiché.\n`);
} catch (e) {
  console.error(e.code === '23505' ? 'Un compte existe déjà avec ce numéro ou cet e-mail.' : e.message);
  process.exitCode = 1;
} finally { await fermer(); }
