// Réglages modifiables par l'administration, stockés dans la table « parametres ».
// Une valeur vide en base laisse la place à la variable d'environnement correspondante, puis à la valeur par défaut.
import { query } from '../db.js';
import { config } from '../config.js';

const CLES = {
  'contact.adresse': () => 'Lambanyi, Conakry, Guinée',
  'contact.telephone': () => '+224 622 08 73 73',
  'contact.whatsapp': () => '+224622087373',
  'contact.email': () => 'allbusiness0019@gmail.com',
  'contact.horaires': () => 'Lun.–sam. 8 h – 19 h · dim. 9 h – 13 h',
  // Numéros marchands et coordonnées bancaires affichés au client qui paie à distance
  'paiement.orange_money': () => '',
  'paiement.mtn_momo': () => '',
  'paiement.banque': () => '',
  // Tarifs des services (GNF TTC) — voir lib/tarifs.js
  'tarif.chauffeur_jour': () => '150000',
  'tarif.interieur_pct': () => '20',
  'tarif.interieur_chauffeur': () => 'oui',
  'tarif.gps_jour': () => '30000',
  'tarif.siege_enfant_jour': () => '25000',
  'tarif.conducteur_additionnel_jour': () => '50000',
  'tarif.protection_jour': () => '75000',
  'tarif.livraison': () => '100000',
  'tarif.aller_simple_ville': () => '100000',
  'tarif.aller_simple_interville': () => '500000',
  'tarif.annulation_heures': () => '48',
  // Véhicule affiché en grand sur la page d'accueil (identifiant ; vide = affichage par défaut)
  'accueil.vehicule_une': () => '',
  // Taux de change indicatifs (GNF pour 1 euro, 1 dollar), pour afficher l'équivalent des prix aux visiteurs étrangers.
  // Le paiement se fait toujours en GNF ; le franc CFA (XOF) se déduit de l'euro (parité fixe).
  'devises.eur': () => '10000',
  'devises.usd': () => '8650',
  // Identité de l'entreprise sur les factures et les protocoles de partenariat
  'entreprise.raison_sociale': () => 'ALLBUSINESS224',
  'entreprise.representant': () => 'Mamadou Aliou Diallo',
  'entreprise.fonction': () => 'Directeur du Service',
  'entreprise.fonction_en': () => 'Service Director',
  'entreprise.rccm': () => '',
  'entreprise.nif': () => '',
  // Factures : TVA appliquée (0 = prix toutes taxes comprises), validité des pro forma et conditions de paiement
  'facture.tva_pct': () => '0',
  'facture.validite_jours': () => '30',
  'facture.echeance_jours': () => '15',
  'facture.conditions': () => 'Paiement en francs guinéens (GNF) au comptoir, par Orange Money, MTN Mobile Money ou virement bancaire.',
  'facture.conditions_en': () => 'Payment in Guinean francs (GNF) at the counter, by Orange Money, MTN Mobile Money or bank transfer.',
  'sms.mode': () => config.sms.mode,
  'sms.numero_test': () => config.sms.numeroTest || '',
  'sms.expediteur': () => config.sms.expediteur || '',
  'sms.service_id': () => config.sms.serviceId || '',
  'sms.secret': () => config.sms.secret || '',
  'sms.telephone_equipe': () => '',
  // E-mails (Resend) : la clé RESEND_API_KEY vient de l'intégration Vercel ; l'expéditeur doit être un domaine vérifié chez Resend
  'email.mode': () => process.env.EMAIL_MODE || 'production',
  'email.expediteur': () => process.env.EMAIL_EXPEDITEUR || 'allbusiness224 <onboarding@resend.dev>',
  'email.adresse_test': () => '',
  'email.equipe': () => '',
};
export const clesParametres = Object.keys(CLES);

const DUREE_CACHE = 30_000;   // chaque instance relit la base au plus toutes les 30 s
let cache = null, lu = 0;

export function invaliderParametres() { cache = null; }

export async function parametres() {
  if (!cache || Date.now() - lu > DUREE_CACHE) {
    const { rows } = await query('SELECT cle, valeur FROM parametres');
    const base = Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
    cache = Object.fromEntries(clesParametres.map((c) => [c, base[c] || CLES[c]()]));
    lu = Date.now();
  }
  return cache;
}

export async function enregistrerParametres(valeurs, utilisateurId) {
  for (const [cle, valeur] of Object.entries(valeurs)) {
    if (!CLES[cle] || valeur === undefined) continue;
    if (valeur === '') await query('DELETE FROM parametres WHERE cle = $1', [cle]);
    else await query(`INSERT INTO parametres (cle, valeur, updated_by) VALUES ($1, $2, $3)
      ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur, updated_by = EXCLUDED.updated_by, updated_at = now()`, [cle, valeur, utilisateurId]);
  }
  invaliderParametres();
}

/** Taux indicatifs : nombre de GNF pour une unité de chaque devise. */
export async function tauxDevises() {
  const p = await parametres();
  const eur = Number(p['devises.eur']) || 0, usd = Number(p['devises.usd']) || 0;
  return { EUR: eur, USD: usd, XOF: eur ? Math.round((eur / 655.957) * 1000) / 1000 : 0 };
}

/** Identité de l'entreprise imprimée sur les documents commerciaux. */
export async function infosEntreprise() {
  const p = await parametres();
  return {
    raisonSociale: p['entreprise.raison_sociale'], representant: p['entreprise.representant'], fonction: p['entreprise.fonction'], fonctionEn: p['entreprise.fonction_en'],
    rccm: p['entreprise.rccm'], nif: p['entreprise.nif'], adresse: p['contact.adresse'], telephone: p['contact.telephone'],
    email: p['contact.email'], banque: p['paiement.banque'], orangeMoney: p['paiement.orange_money'], mtnMomo: p['paiement.mtn_momo'],
    tvaPct: Number(p['facture.tva_pct']) || 0, validiteJours: Number(p['facture.validite_jours']) || 30,
    echeanceJours: Number(p['facture.echeance_jours']) || 0, conditions: p['facture.conditions'], conditionsEn: p['facture.conditions_en'],
  };
}

export async function contactPublic() {
  const p = await parametres();
  return {
    adresse: p['contact.adresse'], telephone: p['contact.telephone'], whatsapp: p['contact.whatsapp'], email: p['contact.email'], horaires: p['contact.horaires'],
    paiement: { orangeMoney: p['paiement.orange_money'], mtnMomo: p['paiement.mtn_momo'], banque: p['paiement.banque'] },
  };
}

/** Grille des services, en nombres. */
export async function grilleTarifs() {
  const p = await parametres();
  const n = (c) => Number(p[`tarif.${c}`]) || 0;
  return {
    chauffeurJour: n('chauffeur_jour'), interieurPct: n('interieur_pct'), interieurChauffeur: p['tarif.interieur_chauffeur'] !== 'non',
    gpsJour: n('gps_jour'), siegeEnfantJour: n('siege_enfant_jour'), conducteurAdditionnelJour: n('conducteur_additionnel_jour'),
    protectionJour: n('protection_jour'), livraison: n('livraison'), allerSimpleVille: n('aller_simple_ville'),
    allerSimpleInterville: n('aller_simple_interville'), annulationHeures: n('annulation_heures'),
  };
}

/** Réglages des e-mails. L'équipe reçoit les alertes à « email.equipe », sinon à l'e-mail de contact du site. */
export async function reglagesEmail() {
  const p = await parametres();
  return {
    mode: p['email.mode'], expediteur: p['email.expediteur'], adresseTest: p['email.adresse_test'] || null,
    equipe: p['email.equipe'] || p['contact.email'] || null, repondreA: p['contact.email'] || null, cle: process.env.RESEND_API_KEY || null,
  };
}

export async function reglagesSms() {
  const p = await parametres();
  return {
    mode: p['sms.mode'], numeroTest: p['sms.numero_test'] || null, expediteur: p['sms.expediteur'] || null,
    serviceId: p['sms.service_id'] || null, secret: p['sms.secret'] || null, telephoneEquipe: p['sms.telephone_equipe'] || null,
    url: config.sms.url,
  };
}
