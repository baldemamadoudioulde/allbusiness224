// Lecture de la flotte et des réservations, mise en forme pour l'API.
import { query } from '../db.js';
import { randomInt } from 'node:crypto';

export const STATUTS_ACTIFS = ['en_attente', 'confirmee', 'en_cours'];

export const SELECT_VEHICULE = `
  SELECT v.*, c.nom AS categorie_nom, c.age_minimum, c.permis_annees, c.ordre AS categorie_ordre,
         a.nom AS agence_nom, a.ville AS agence_ville
    FROM vehicules v JOIN categories c ON c.id = v.categorie_id JOIN agences a ON a.id = v.agence_id`;

/** Fiche publique (sans immatriculation ni données internes). */
export function vehiculePublic(v) {
  return {
    id: v.id, marque: v.marque, modele: v.modele, annee: v.annee, couleur: v.couleur,
    categorie: { id: v.categorie_id, nom: v.categorie_nom, ageMinimum: v.age_minimum, permisAnnees: v.permis_annees },
    agence: { id: v.agence_id, nom: v.agence_nom, ville: v.agence_ville },
    transmission: v.transmission, carburant: v.carburant, places: v.places, portes: v.portes, bagages: v.bagages,
    climatisation: v.climatisation, quatreRoues: v.quatre_roues, equipements: v.equipements, description: v.description,
    prixJour: v.prix_jour, caution: v.caution, kmInclusJour: v.km_inclus_jour, prixKmSupp: v.prix_km_supp,
    chauffeurObligatoire: v.chauffeur_obligatoire, photo: v.photo, vedette: v.vedette,
    ...(v.disponible !== undefined ? { disponible: v.disponible } : {}),
  };
}

/** Fiche complète pour le personnel. */
export function vehiculeInterne(v) {
  return {
    ...vehiculePublic(v), immatriculation: v.immatriculation, kilometrage: v.kilometrage, statut: v.statut,
    assuranceFin: v.assurance_fin, visiteTechniqueFin: v.visite_technique_fin,
  };
}

/** Le véhicule est-il libre sur [debut, fin + 2 h) ? (la base reste l'arbitre final grâce à la contrainte d'exclusion) */
export async function estLibre(vehiculeId, debut, fin, client = { query }) {
  const { rowCount } = await client.query(
    `SELECT 1 FROM reservations WHERE vehicule_id = $1 AND statut = ANY($4)
        AND periode && tstzrange($2::timestamptz, $3::timestamptz + interval '2 hours', '[)')`, [vehiculeId, debut, fin, STATUTS_ACTIFS]);
  return rowCount === 0;
}

/** Référence lisible au comptoir et au téléphone : AB-2612-K7QX (sans 0/O ni 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function nouvelleReference(d = new Date()) {
  const aamm = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `AB-${aamm}-${s}`;
}

export function reservationPublique(r) {
  return {
    id: r.id, reference: r.reference, statut: r.statut,
    vehicule: r.marque ? { id: r.vehicule_id, marque: r.marque, modele: r.modele, categorie: r.categorie_nom, photo: r.photo, categorieId: r.categorie_id, couleur: r.couleur, immatriculation: r.immatriculation } : { id: r.vehicule_id },
    agenceDepart: { id: r.agence_depart_id, nom: r.depart_nom, ville: r.depart_ville, adresse: r.depart_adresse },
    agenceRetour: { id: r.agence_retour_id, nom: r.retour_nom, ville: r.retour_ville, adresse: r.retour_adresse },
    debut: r.debut, fin: r.fin, zone: r.zone, avecChauffeur: r.avec_chauffeur, options: r.options, adresseLivraison: r.adresse_livraison,
    conducteur: { nom: r.conducteur_nom, telephone: r.conducteur_telephone, naissance: r.conducteur_naissance, permisNumero: r.permis_numero, permisDate: r.permis_date },
    jours: r.jours, detailPrix: r.detail_prix, montantTotal: r.montant_total, caution: r.caution, fraisSupplementaires: r.frais_supplementaires,
    modePaiement: r.mode_paiement, paiementReference: r.paiement_reference, paiementStatut: r.paiement_statut,
    kmDepart: r.km_depart, kmRetour: r.km_retour, carburantDepart: r.carburant_depart, carburantRetour: r.carburant_retour,
    remiseAt: r.remise_at, retourAt: r.retour_at, motifAnnulation: r.motif_annulation, annuleePar: r.annulee_par,
    noteClient: r.note_client, createdAt: r.created_at,
    ...(r.client_prenom ? { client: { id: r.client_id, prenom: r.client_prenom, nom: r.client_nom, telephone: r.client_telephone, email: r.client_email, entreprise: r.client_entreprise, langue: r.client_langue } } : {}),
    ...(r.note_interne !== undefined ? { noteInterne: r.note_interne } : {}),
  };
}

export const SELECT_RESERVATION = `
  SELECT r.*, v.marque, v.modele, v.photo, v.categorie_id, v.couleur, v.immatriculation, c.nom AS categorie_nom,
         ad.nom AS depart_nom, ad.ville AS depart_ville, ad.adresse AS depart_adresse,
         ar.nom AS retour_nom, ar.ville AS retour_ville, ar.adresse AS retour_adresse,
         u.prenom AS client_prenom, u.nom AS client_nom, u.telephone AS client_telephone, u.email AS client_email, u.entreprise AS client_entreprise, u.langue AS client_langue
    FROM reservations r
    JOIN vehicules v ON v.id = r.vehicule_id JOIN categories c ON c.id = v.categorie_id
    JOIN agences ad ON ad.id = r.agence_depart_id JOIN agences ar ON ar.id = r.agence_retour_id
    JOIN utilisateurs u ON u.id = r.client_id`;

export const journaliser = (client, reservationId, utilisateurId, action, detail = null) =>
  client.query('INSERT INTO reservations_journal (reservation_id, utilisateur_id, action, detail) VALUES ($1,$2,$3,$4)', [reservationId, utilisateurId, action, detail]);

/** Format court pour les SMS : 12/01 a 09h00 */
export const dateSms = (d) => {
  const x = new Date(d);
  return `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')} a ${String(x.getUTCHours()).padStart(2, '0')}h${String(x.getUTCMinutes()).padStart(2, '0')}`;
};
