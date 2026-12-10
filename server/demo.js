// Jeu de démonstration : agences supplémentaires, flotte, comptes et réservations FICTIFS.
// À n'utiliser qu'en local ou sur un site de présentation : la vraie flotte se saisit dans l'administration.
// Usage : npm run db:demo   (refusé en production)
import { fileURLToPath } from 'node:url';
import { query, transaction, fermer } from './db.js';
import { hacher } from './lib/mots-de-passe.js';
import { config } from './config.js';
import { calculerDevis } from './lib/tarifs.js';
import { grilleTarifs } from './lib/parametres.js';
import { nouvelleReference } from './lib/flotte.js';

export const MOT_DE_PASSE_DEMO = 'Demo2026!';

const AGENCES = [
  ['aeroport-gbessia', 'Conakry – Aéroport de Gbessia', 'Conakry', 'Aéroport international Ahmed Sékou Touré, Gbessia, Matoto', true, 2],
  ['kaloum', 'Conakry – Kaloum (centre-ville)', 'Conakry', 'Avenue de la République, Kaloum', false, 3],
  ['kindia', 'Kindia', 'Kindia', 'Centre-ville, Kindia', false, 4],
  ['boke', 'Boké', 'Boké', 'Route de Kamsar, Boké', false, 5],
  ['labe', 'Labé', 'Labé', 'Quartier Tata, Labé', false, 6],
  ['kankan', 'Kankan', 'Kankan', 'Quartier Salamani, Kankan', false, 7],
];

// [catégorie, agence, marque, modèle, année, immat, couleur, transmission, carburant, places, portes, bagages, 4x4, prix/jour, caution, km/jour, chauffeur obligatoire, vedette, équipements]
const FLOTTE = [
  ['economique', 'lambanyi', 'Toyota', 'Yaris', 2022, 'RC-1021-A', 'Blanc', 'automatique', 'essence', 5, 5, 2, false, 350000, 2000000, 250, false, true, ['Bluetooth', 'Caméra de recul']],
  ['economique', 'kaloum', 'Hyundai', 'i10', 2021, 'RC-1145-B', 'Rouge', 'manuelle', 'essence', 4, 5, 1, false, 300000, 1500000, 250, false, false, ['Bluetooth']],
  ['economique', 'aeroport-gbessia', 'Suzuki', 'Swift', 2023, 'RC-1388-C', 'Gris', 'automatique', 'essence', 5, 5, 2, false, 375000, 2000000, 250, false, false, ['Apple CarPlay', 'Bluetooth']],
  ['berline', 'lambanyi', 'Toyota', 'Corolla', 2022, 'RC-2210-A', 'Noir', 'automatique', 'essence', 5, 4, 3, false, 550000, 3000000, 300, false, true, ['Régulateur de vitesse', 'Caméra de recul', 'Bluetooth']],
  ['berline', 'aeroport-gbessia', 'Hyundai', 'Elantra', 2021, 'RC-2342-D', 'Blanc', 'automatique', 'essence', 5, 4, 3, false, 500000, 3000000, 300, false, false, ['Bluetooth', 'Écran tactile']],
  ['suv', 'lambanyi', 'Toyota', 'RAV4', 2022, 'RC-3105-A', 'Gris', 'automatique', 'essence', 5, 5, 4, true, 850000, 5000000, 300, false, true, ['Transmission intégrale', 'Caméra de recul', 'Apple CarPlay']],
  ['suv', 'kaloum', 'Hyundai', 'Tucson', 2023, 'RC-3220-B', 'Bleu', 'automatique', 'diesel', 5, 5, 4, false, 800000, 5000000, 300, false, false, ['Toit panoramique', 'Caméra de recul']],
  ['suv', 'kindia', 'Kia', 'Sportage', 2021, 'KD-3301-A', 'Blanc', 'automatique', 'diesel', 5, 5, 4, false, 750000, 5000000, 300, false, false, ['Bluetooth', 'Climatisation automatique']],
  ['pick-up', 'lambanyi', 'Toyota', 'Hilux double cabine', 2023, 'RC-4110-A', 'Noir', 'automatique', 'diesel', 5, 4, 6, true, 1000000, 6000000, 0, false, true, ['4x4 enclenchable', 'Benne bâchée', 'Pare-buffle']],
  ['pick-up', 'boke', 'Toyota', 'Hilux double cabine', 2022, 'BK-4120-A', 'Blanc', 'manuelle', 'diesel', 5, 4, 6, true, 950000, 6000000, 0, false, false, ['4x4 enclenchable', 'Snorkel', 'Gyrophare minier']],
  ['pick-up', 'kankan', 'Mitsubishi', 'L200', 2021, 'KN-4202-A', 'Gris', 'manuelle', 'diesel', 5, 4, 6, true, 900000, 6000000, 0, false, false, ['4x4 enclenchable', 'Pare-buffle']],
  ['4x4', 'lambanyi', 'Toyota', 'Land Cruiser Prado', 2022, 'RC-5101-A', 'Blanc', 'automatique', 'diesel', 7, 5, 5, true, 1500000, 10000000, 0, false, true, ['7 places', 'Blocage de différentiel', 'Caméra 360°']],
  ['4x4', 'aeroport-gbessia', 'Toyota', 'Land Cruiser V8', 2021, 'RC-5180-D', 'Noir', 'automatique', 'diesel', 7, 5, 5, true, 1800000, 12000000, 0, false, false, ['Sièges cuir', 'Réfrigérateur', 'Blocage de différentiel']],
  ['4x4', 'labe', 'Toyota', 'Land Cruiser GX', 2020, 'LB-5203-A', 'Beige', 'manuelle', 'diesel', 7, 5, 5, true, 1300000, 10000000, 0, false, false, ['Treuil', 'Galerie de toit']],
  ['minibus', 'lambanyi', 'Toyota', 'Hiace', 2022, 'RC-6101-A', 'Blanc', 'manuelle', 'diesel', 15, 4, 10, false, 1200000, 0, 0, true, false, ['15 places', 'Climatisation arrière']],
  ['minibus', 'kaloum', 'Toyota', 'Coaster', 2021, 'RC-6150-B', 'Blanc', 'manuelle', 'diesel', 30, 2, 15, false, 2000000, 0, 0, true, false, ['30 places', 'Sono', 'Soute à bagages']],
  ['prestige', 'kaloum', 'Mercedes-Benz', 'Classe E', 2022, 'RC-7101-B', 'Noir', 'automatique', 'essence', 5, 4, 3, false, 2000000, 15000000, 200, false, true, ['Sièges cuir chauffants', 'Ambiance lumineuse', 'Décoration mariage sur demande']],
  ['prestige', 'lambanyi', 'Lexus', 'LX 600', 2023, 'RC-7120-A', 'Blanc nacré', 'automatique', 'essence', 7, 5, 4, true, 3000000, 20000000, 200, false, false, ['Sièges massants', 'Mark Levinson', 'Réfrigérateur']],
];

const DESCRIPTIONS = {
  economique: 'Parfaite pour la ville : consommation réduite, facile à garer à Kaloum comme à Ratoma, climatisation efficace.',
  berline: 'Berline confortable pour vos rendez-vous d’affaires et transferts aéroport, avec un grand coffre.',
  suv: 'SUV polyvalent et confortable, à l’aise sur la corniche comme sur les routes de l’intérieur.',
  'pick-up': 'Le pick-up de référence en Guinée : fiable sur les pistes, idéal pour les chantiers et les sites miniers. Kilométrage illimité.',
  '4x4': 'Le 4x4 des missions et des longs trajets (Labé, Kankan, N’Zérékoré). Robuste, spacieux et climatisé. Kilométrage illimité.',
  minibus: 'Transport de groupe avec chauffeur expérimenté : séminaires, délégations, mariages, excursions.',
  prestige: 'Pour vos cérémonies et accueils VIP : véhicule haut de gamme, préparé avec soin. Chauffeur en tenue sur demande.',
};

// Flotte d'exemple seule (aucun compte, aucune réservation). Avec agenceUnique, tous les véhicules sont rattachés
// à cette agence et aucune agence fictive n'est créée : c'est le mode utilisé sur le site en ligne.
// Photos d'illustration générées par IA (public/assets/flotte/<immatriculation>.webp), à remplacer par de vraies photos.
const PHOTOS_IA = new Set(['RC-1021-A', 'RC-1145-B', 'RC-1388-C', 'RC-2210-A', 'RC-2342-D', 'RC-3105-A', 'RC-3220-B', 'KD-3301-A',
  'BK-4120-A', 'KN-4202-A', 'RC-5101-A', 'RC-5180-D', 'LB-5203-A', 'RC-6101-A', 'RC-6150-B', 'RC-7101-B', 'RC-7120-A']);
function photoDemo(immat) {
  if (immat === 'RC-4110-A') return '/assets/hilux.webp';
  return PHOTOS_IA.has(immat) ? `/assets/flotte/${immat}.webp` : null;
}

// Donne leur photo aux véhicules de démonstration qui n'en ont pas encore (une photo mise par l'agence n'est jamais remplacée).
export async function appliquerPhotosDemo(c) {
  let n = 0;
  for (const immat of PHOTOS_IA) {
    const { rowCount } = await c.query(`UPDATE vehicules SET photo = $1 WHERE immatriculation = $2 AND photo IS NULL`, [photoDemo(immat), immat]);
    n += rowCount;
  }
  return n;
}

export async function insererFlotte(c, { agenceUnique = null } = {}) {
  if (!agenceUnique) {
    for (const [id, nom, ville, adresse, aeroport, ordre] of AGENCES) {
      await c.query(`INSERT INTO agences (id, nom, ville, adresse, telephone, aeroport, ordre, horaires) VALUES ($1,$2,$3,$4,'+224 622 08 73 73',$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
        [id, nom, ville, adresse, aeroport, ordre, aeroport ? 'Tous les jours, selon les vols' : 'Lun.–sam. 8 h – 18 h']);
    }
  }
  let n = 0;
  for (const f of FLOTTE) {
    const [cat, agenceDemo, marque, modele, annee, immat, couleur, trans, carb, places, portes, bagages, qr, prix, caution, km, chauffeur, vedette, equip] = f;
    const ag = agenceUnique || agenceDemo;
    const { rowCount } = await c.query(`INSERT INTO vehicules (categorie_id, agence_id, marque, modele, annee, immatriculation, couleur, transmission, carburant, places, portes, bagages,
        quatre_roues, prix_jour, caution, km_inclus_jour, chauffeur_obligatoire, vedette, equipements, description, kilometrage, photo,
        assurance_fin, visite_technique_fin)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22, current_date + $23::int, current_date + $24::int)
      ON CONFLICT (immatriculation) DO NOTHING`,
    [cat, ag, marque, modele, annee, immat, couleur, trans, carb, places, portes, bagages, qr, prix, caution, km, chauffeur, vedette, equip, DESCRIPTIONS[cat],
      20000 + (immat.charCodeAt(5) * 397) % 60000, photoDemo(immat),
      immat.endsWith('B') ? 20 : 200, immat.endsWith('D') ? 12 : 150]);
    n += rowCount;
  }
  return n;
}

export async function chargerDemo() {
  if (config.production) throw new Error('Jeu de démonstration interdit en production.');
  const hash = await hacher(MOT_DE_PASSE_DEMO);
  await transaction(async (c) => {
    await insererFlotte(c);
    const comptes = [
      ['admin', 'Admin', 'Démo', '+224620000001', 'admin@allbusiness224.demo', null],
      ['agent', 'Agent', 'Démo', '+224620000002', 'agent@allbusiness224.demo', null],
      ['client', 'Fatoumata', 'Camara', '+224620112233', 'f.camara@exemple.gn', null],
      ['client', 'Ibrahima', 'Sow', '+224655443322', null, 'Société Minière de Boké (exemple)'],
    ];
    for (const [role, prenom, nom, tel, email, entreprise] of comptes) {
      await c.query(`INSERT INTO utilisateurs (role, prenom, nom, telephone, email, entreprise, mot_de_passe_hash) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (telephone) DO NOTHING`,
        [role, prenom, nom, tel, email, entreprise, hash]);
    }
  });
  // Quelques réservations, aux prix réellement calculés
  const { rows: [{ n }] } = await query('SELECT count(*)::int AS n FROM reservations');
  if (n > 0) return;
  const t = await grilleTarifs();
  const { rows: vs } = await query('SELECT v.*, a.ville FROM vehicules v JOIN agences a ON a.id = v.agence_id');
  const { rows: cl } = await query(`SELECT id, prenom, nom, telephone FROM utilisateurs WHERE role = 'client' ORDER BY id`);
  const jour = (j, h = 9) => { const d = new Date(); d.setUTCHours(h, 0, 0, 0); return new Date(d.getTime() + j * 86400_000); };
  const plan = [
    ['RC-4110-A', 0, -2, 3, 'en_cours', 'paye', 'orange_money', false],
    ['RC-5101-A', 0, 1, 5, 'confirmee', 'a_verifier', 'mtn_momo', true],
    ['RC-1021-A', 1, 2, 4, 'en_attente', 'non_paye', 'agence', false],
    ['RC-3105-A', 1, -20, 6, 'terminee', 'paye', 'agence', false],
    ['RC-2210-A', 0, -40, 3, 'terminee', 'paye', 'virement', false],
    ['RC-6101-A', 1, 6, 2, 'confirmee', 'paye', 'virement', true],
  ];
  for (const [immat, ci, dj, duree, statut, paiement, mode, chauffeur] of plan) {
    const v = vs.find((x) => x.immatriculation === immat);
    const client = cl[ci];
    const debut = jour(dj), fin = jour(dj + duree, 18);
    const agence = { id: v.agence_id, ville: v.ville };
    const devis = calculerDevis(v, { debut, fin, zone: chauffeur ? 'interieur' : 'conakry', avecChauffeur: chauffeur, options: chauffeur ? [] : ['protection'], agenceDepart: agence, agenceRetour: agence }, t);
    const enCours = ['en_cours', 'terminee'].includes(statut);
    await query(`INSERT INTO reservations (reference, client_id, vehicule_id, agence_depart_id, agence_retour_id, debut, fin, zone, avec_chauffeur, options,
        conducteur_nom, conducteur_telephone, conducteur_naissance, permis_numero, permis_date, jours, detail_prix, montant_total, caution,
        mode_paiement, paiement_reference, paiement_statut, statut, km_depart, carburant_depart, remise_at, km_retour, carburant_retour, retour_at, created_at)
      VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28, $5::timestamptz - interval '5 days')`,
    [nouvelleReference(debut), client.id, v.id, v.agence_id, debut, fin, chauffeur ? 'interieur' : 'conakry', devis.avecChauffeur, devis.options,
      `${client.prenom} ${client.nom}`, client.telephone, chauffeur ? null : '1990-04-12', chauffeur ? null : 'GN-0458812', chauffeur ? null : '2012-06-01',
      devis.jours, JSON.stringify(devis.lignes), devis.total, devis.caution, mode, mode === 'agence' ? null : 'MP2612.0034.A' + ci, paiement, statut,
      enCours ? v.kilometrage : null, enCours ? 8 : null, enCours ? debut : null,
      statut === 'terminee' ? v.kilometrage + 640 : null, statut === 'terminee' ? 7 : null, statut === 'terminee' ? fin : null]);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  chargerDemo()
    .then(() => console.log(`Jeu de démonstration chargé. Mot de passe de tous les comptes : ${MOT_DE_PASSE_DEMO}
  Administration : 620 00 00 01 · Agent : 620 00 00 02 · Clients : 620 11 22 33, 655 44 33 22`))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(fermer);
}
