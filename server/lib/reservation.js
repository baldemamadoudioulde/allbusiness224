// Règles de réservation communes au devis et à la réservation elle-même.
import { z } from 'zod';
import { query } from '../db.js';
import { ErreurHttp } from './outils.js';
import { grilleTarifs } from './parametres.js';
import { calculerDevis, OPTIONS, DUREE_MAX_JOURS, DELAI_MIN_HEURES, age } from './tarifs.js';
import { SELECT_VEHICULE, estLibre } from './flotte.js';
import { dateHeure, date, texte, texteFacultatif, telephone } from './validation.js';

export const schemaDevis = z.object({
  vehiculeId: z.coerce.number().int().positive(),
  agenceDepart: z.string().max(40),
  agenceRetour: z.string().max(40).optional().nullable(),
  debut: dateHeure,
  fin: dateHeure,
  zone: z.enum(['conakry', 'interieur']).default('conakry'),
  avecChauffeur: z.boolean().default(false),
  options: z.array(z.enum(OPTIONS)).max(OPTIONS.length).default([]),
});

export const schemaReservation = schemaDevis.extend({
  adresseLivraison: texteFacultatif(200),
  conducteur: z.object({
    nom: texte(3, 120),
    telephone,
    naissance: date.optional().nullable(),
    permisNumero: texteFacultatif(40),
    permisDate: date.optional().nullable(),
  }),
  modePaiement: z.enum(['agence', 'orange_money', 'mtn_momo', 'virement']),
  paiementReference: texteFacultatif(60),
  note: texteFacultatif(500),
  accepteConditions: z.literal(true, { error: 'Acceptez les conditions de location pour continuer.' }),
});

/** Charge et contrôle tout ce qui ne dépend pas du conducteur ; renvoie le devis. */
export async function preparer(d, { maintenant = new Date() } = {}) {
  const { rows: [v] } = await query(`${SELECT_VEHICULE} WHERE v.id = $1`, [d.vehiculeId]);
  if (!v || v.statut === 'retire') throw new ErreurHttp(404, 'Véhicule introuvable.');
  const { rows: agences } = await query('SELECT * FROM agences WHERE id = ANY($1) AND active', [[d.agenceDepart, d.agenceRetour || d.agenceDepart]]);
  const agenceDepart = agences.find((a) => a.id === d.agenceDepart);
  const agenceRetour = agences.find((a) => a.id === (d.agenceRetour || d.agenceDepart));
  if (!agenceDepart) throw new ErreurHttp(400, 'Choisissez une agence de départ.', { agenceDepart: 'Agence inconnue.' });
  if (!agenceRetour) throw new ErreurHttp(400, 'Choisissez une agence de retour.', { agenceRetour: 'Agence inconnue.' });
  if (d.fin <= d.debut) throw new ErreurHttp(400, 'La date de retour doit suivre la date de départ.', { fin: 'Retour avant le départ.' });
  if (d.debut < new Date(maintenant.getTime() + DELAI_MIN_HEURES * 3600_000)) {
    throw new ErreurHttp(400, `Le départ doit être prévu au moins ${DELAI_MIN_HEURES} heures à l'avance. Pour un besoin immédiat, appelez-nous.`, { debut: 'Trop proche.' });
  }
  if (d.debut > new Date(maintenant.getTime() + 365 * 86400_000)) throw new ErreurHttp(400, 'Réservation possible jusqu’à 12 mois à l’avance.', { debut: 'Trop lointain.' });
  if ((d.fin - d.debut) / 86400_000 > DUREE_MAX_JOURS) {
    throw new ErreurHttp(400, `Au-delà de ${DUREE_MAX_JOURS} jours, demandez un devis de location longue durée (page Entreprises).`, { fin: 'Durée trop longue.' });
  }
  const devis = calculerDevis(v, { ...d, agenceDepart, agenceRetour }, await grilleTarifs());
  return { vehicule: v, agenceDepart, agenceRetour, devis };
}

/** Conditions du conducteur (âge et ancienneté du permis selon la catégorie), sauf location avec chauffeur. */
export function controlerConducteur(c, vehicule, debut, avecChauffeur) {
  if (avecChauffeur) return;
  const champs = {};
  if (!c.naissance) champs['conducteur.naissance'] = 'Date de naissance obligatoire.';
  if (!c.permisNumero) champs['conducteur.permisNumero'] = 'Numéro de permis obligatoire.';
  if (!c.permisDate) champs['conducteur.permisDate'] = 'Date d’obtention du permis obligatoire.';
  if (Object.keys(champs).length) throw new ErreurHttp(400, 'Sans chauffeur, renseignez le permis de conduire du conducteur.', champs);
  if (age(c.naissance, debut) < vehicule.age_minimum) {
    throw new ErreurHttp(400, `Le conducteur doit avoir au moins ${vehicule.age_minimum} ans pour cette catégorie. Choisissez l’option chauffeur.`, { 'conducteur.naissance': `${vehicule.age_minimum} ans minimum.` });
  }
  if (new Date(c.permisDate) > debut) throw new ErreurHttp(400, 'Date d’obtention du permis invalide.', { 'conducteur.permisDate': 'Date future.' });
  if (age(c.permisDate, debut) < vehicule.permis_annees) {
    throw new ErreurHttp(400, `Permis exigé depuis au moins ${vehicule.permis_annees} ans pour cette catégorie. Choisissez l’option chauffeur.`, { 'conducteur.permisDate': `${vehicule.permis_annees} ans de permis minimum.` });
  }
}

export { estLibre };
