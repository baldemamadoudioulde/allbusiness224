// Moteur de prix : seule source de vérité (le navigateur demande le devis à l'API, il ne calcule rien).
// Principes repris des grands loueurs : prix dégressif selon la durée, services facturés à la journée,
// frais d'aller simple quand l'agence de retour diffère, caution non encaissée.
// En Guinée (fuseau GMT toute l'année), les heures saisies sont celles de Conakry.

export const DEGRESSIF = [
  { min: 30, pct: 20 },
  { min: 14, pct: 15 },
  { min: 7, pct: 10 },
  { min: 4, pct: 5 },
];
export const OPTIONS = ['gps', 'siege_enfant', 'conducteur_additionnel', 'protection', 'livraison'];
export const LIBELLES_OPTIONS = {
  gps: 'GPS', siege_enfant: 'Siège enfant', conducteur_additionnel: 'Conducteur additionnel',
  protection: 'Protection totale (rachat de franchise)', livraison: 'Livraison et reprise à votre adresse',
};
const TOLERANCE_MIN = 59;   // une heure de retard tolérée avant de compter une journée de plus
export const DUREE_MAX_JOURS = 90;
export const DELAI_MIN_HEURES = 2;

export function nbJours(debut, fin) {
  const minutes = (fin - debut) / 60_000;
  return Math.max(1, Math.ceil((minutes - TOLERANCE_MIN) / 1440));
}
export const remiseDuree = (jours) => DEGRESSIF.find((d) => jours >= d.min)?.pct ?? 0;
const arrondi = (n) => Math.round(n / 1000) * 1000;   // montants ronds, au millier de GNF

/**
 * @param v véhicule (prix_jour, caution, chauffeur_obligatoire, km_inclus_jour)
 * @param d { debut: Date, fin: Date, zone, avecChauffeur, options[], agenceDepart, agenceRetour (objets avec id et ville) }
 * @param t grille des services (lib/parametres.js grilleTarifs)
 */
export function calculerDevis(v, d, t) {
  const jours = nbJours(d.debut, d.fin);
  const chauffeurImpose = v.chauffeur_obligatoire || (d.zone === 'interieur' && t.interieurChauffeur);
  const avecChauffeur = !!d.avecChauffeur || chauffeurImpose;
  const options = [...new Set(d.options || [])].filter((o) => OPTIONS.includes(o) && !(avecChauffeur && o === 'conducteur_additionnel'));
  const lignes = [];
  const location = v.prix_jour * jours;
  lignes.push({ code: 'location', libelle: `Location ${jours} jour${jours > 1 ? 's' : ''} × ${v.prix_jour.toLocaleString('fr-FR')} GNF`, montant: location });
  const pct = remiseDuree(jours);
  let base = location;
  if (pct) {
    const remise = -arrondi(location * pct / 100);
    lignes.push({ code: 'remise', libelle: `Remise longue durée (−${pct} %)`, montant: remise });
    base += remise;
  }
  if (d.zone === 'interieur' && t.interieurPct) lignes.push({ code: 'interieur', libelle: `Circulation à l'intérieur du pays (+${t.interieurPct} %)`, montant: arrondi(base * t.interieurPct / 100) });
  if (avecChauffeur) lignes.push({ code: 'chauffeur', libelle: `Chauffeur professionnel (${jours} j)${chauffeurImpose ? ' — obligatoire' : ''}`, montant: t.chauffeurJour * jours });
  const parJour = { gps: t.gpsJour, siege_enfant: t.siegeEnfantJour, conducteur_additionnel: t.conducteurAdditionnelJour, protection: t.protectionJour };
  for (const o of options) {
    if (o === 'livraison') lignes.push({ code: o, libelle: LIBELLES_OPTIONS[o], montant: t.livraison });
    else lignes.push({ code: o, libelle: `${LIBELLES_OPTIONS[o]} (${jours} j)`, montant: parJour[o] * jours });
  }
  if (d.agenceDepart && d.agenceRetour && d.agenceDepart.id !== d.agenceRetour.id) {
    const memeVille = d.agenceDepart.ville === d.agenceRetour.ville;
    lignes.push({ code: 'aller_simple', libelle: `Aller simple (${memeVille ? 'même ville' : `${d.agenceDepart.ville} → ${d.agenceRetour.ville}`})`, montant: memeVille ? t.allerSimpleVille : t.allerSimpleInterville });
  }
  const total = lignes.reduce((s, l) => s + l.montant, 0);
  return {
    jours, lignes, total, options, avecChauffeur, chauffeurImpose,
    remisePct: pct,
    prixMoyenJour: Math.round(total / jours / 1000) * 1000,
    // Avec chauffeur, le véhicule reste sous la garde de notre équipe : pas de caution
    caution: avecChauffeur ? 0 : v.caution,
    kmInclus: v.km_inclus_jour ? v.km_inclus_jour * jours : null,
  };
}

/** Âge révolu à une date. */
export function age(naissance, a) {
  const n = new Date(naissance), d = new Date(a);
  let ans = d.getUTCFullYear() - n.getUTCFullYear();
  if (d.getUTCMonth() < n.getUTCMonth() || (d.getUTCMonth() === n.getUTCMonth() && d.getUTCDate() < n.getUTCDate())) ans--;
  return ans;
}
