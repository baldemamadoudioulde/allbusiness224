// Modèles de protocoles de partenariat. Le texte généré est ensuite modifiable librement dans l'administration.
// Format du texte : une ligne « Article N – Titre » ouvre un article, une ligne « - … » est un point de liste,
// une ligne vide sépare les paragraphes (voir public/js/document.js qui le met en page).
// Textes à faire relire par un juriste avant le premier envoi. Version anglaise : modeles-protocole-en.js.
import { MODELES_TEXTE_EN } from './modeles-protocole-en.js';
export { MODELES_EN } from './modeles-protocole-en.js';

export const MODELES = {
  entreprise: 'Entreprise cliente (tarifs négociés, location courte et longue durée)',
  apporteur: 'Apporteur d’affaires (hôtel, agence de voyage, organisateur d’événements)',
  proprietaire: 'Propriétaire de véhicules (mise à disposition en gestion)',
};

const DEFAUTS = {
  entreprise: { remisePct: 10, dureeMois: 12, delaiPaiement: 30 },
  apporteur: { commissionPct: 10, dureeMois: 12, delaiPaiement: 15 },
  proprietaire: { partageProprietairePct: 70, dureeMois: 12, delaiPaiement: 10 },
};
export const conditionsParDefaut = (modele) => ({ ...DEFAUTS[modele] });

const dateLongue = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'la date de signature');
const mois = (n) => `${n} mois`;

function parties(e, p) {
  const ident = (x) => [x.rccm && `RCCM ${x.rccm}`, x.nif && `NIF ${x.nif}`].filter(Boolean).join(', ');
  return `Entre les soussignés :

${e.raisonSociale}, société de location de véhicules dont le siège est situé à ${e.adresse}${ident(e) ? ` (${ident(e)})` : ''}, représentée par ${e.representant}, ${e.fonction}, ci-après dénommée « allbusiness224 »,

d'une part,

et

${p.raisonSociale}${p.adresse ? `, situé(e) à ${p.adresse}` : ''}${ident(p) ? ` (${ident(p)})` : ''}, représenté(e) par ${p.representant}${p.fonction ? `, ${p.fonction}` : ''}, ci-après dénommé(e) « le Partenaire »,

d'autre part,

ci-après ensemble « les Parties ».`;
}

const FIN = (c, n) => `Article ${n} – Durée et résiliation
Le présent protocole prend effet le ${dateLongue(c.dateEffet)} pour une durée de ${mois(c.dureeMois)}. Il est renouvelé tacitement pour des périodes successives de même durée, sauf dénonciation par l'une des Parties avec un préavis d'un (1) mois, par écrit (courrier, e-mail ou message avec accusé de réception).

En cas de manquement grave de l'une des Parties à ses obligations, l'autre Partie peut résilier le protocole de plein droit quinze (15) jours après une mise en demeure restée sans effet. Les locations en cours à la date de résiliation restent régies par le présent protocole jusqu'à leur terme.

Article ${n + 1} – Confidentialité
Les Parties s'engagent à garder confidentielles les conditions financières du présent protocole ainsi que les informations commerciales échangées pour son exécution, pendant toute sa durée et deux (2) ans après son terme.

Article ${n + 2} – Règlement des différends
Le présent protocole est soumis au droit guinéen. Les Parties s'efforcent de régler à l'amiable tout différend relatif à son interprétation ou à son exécution. À défaut d'accord dans un délai de trente (30) jours, le différend est porté devant les juridictions compétentes de Conakry.${c.conditionsParticulieres ? `

Article ${n + 3} – Conditions particulières
${c.conditionsParticulieres}` : ''}`;

const MODELES_TEXTE = {
  entreprise: (e, p, c) => ({
    objet: `Protocole de partenariat – location de véhicules à tarifs préférentiels pour ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Objet
Le présent protocole a pour objet de définir les conditions dans lesquelles allbusiness224 met à la disposition du Partenaire, de ses dirigeants, employés, consultants et invités, des véhicules de location (citadines, berlines, SUV, pick-up, 4x4, minibus), avec ou sans chauffeur, à Conakry et sur l'ensemble du territoire guinéen.

Article 2 – Conditions tarifaires
Le Partenaire bénéficie d'une remise de ${c.remisePct} % sur les tarifs publics en vigueur d'allbusiness224, cumulable avec les remises de longue durée (−5 % dès 4 jours, −10 % dès 7 jours, −15 % dès 14 jours, −20 % dès 30 jours).${c.vehicules ? `

Le Partenaire prévoit un besoin d'environ ${c.vehicules} véhicule(s). Pour une mise à disposition continue de plus de trois (3) mois, une grille mensuelle spécifique peut être établie par avenant.` : ''}

Les prix sont exprimés en francs guinéens (GNF), toutes taxes comprises. Le carburant, les péages et les éventuelles amendes restent à la charge du Partenaire.

Article 3 – Réservations
Les réservations sont adressées par les personnes habilitées du Partenaire par téléphone, WhatsApp, e-mail ou sur le site allbusiness224, au moins vingt-quatre (24) heures à l'avance, sauf urgence. allbusiness224 confirme chaque réservation par écrit (SMS ou e-mail).

Le Partenaire communique à allbusiness224 la liste des personnes habilitées à réserver et la tient à jour.

Article 4 – Facturation et paiement
allbusiness224 adresse au Partenaire une facture à la fin de chaque location ou, pour les locations de longue durée, une facture mensuelle. Les factures sont payables dans un délai de ${c.delaiPaiement} jours à compter de leur réception, par virement bancaire, Orange Money, MTN Mobile Money ou au comptoir.

En cas de retard de paiement, allbusiness224 peut suspendre les nouvelles mises à disposition jusqu'au règlement des sommes dues.

Article 5 – Engagements d'allbusiness224
allbusiness224 s'engage à :
- fournir des véhicules en bon état de marche, entretenus, assurés et à jour de leur visite technique ;
- remplacer dans les meilleurs délais tout véhicule immobilisé par une panne non imputable au Partenaire ;
- mettre à disposition, à la demande, des chauffeurs expérimentés, connaissant Conakry et les routes de l'intérieur du pays ;
- assurer une assistance joignable par téléphone et WhatsApp pendant toute la durée des locations.

Article 6 – Engagements du Partenaire
Le Partenaire s'engage à :
- faire utiliser les véhicules par des conducteurs titulaires d'un permis valide et répondant aux conditions d'âge et d'ancienneté de permis d'allbusiness224 ;
- respecter les conditions générales de location d'allbusiness224, qui s'appliquent pour tout ce qui n'est pas prévu au présent protocole ;
- signaler sans délai tout accident, panne ou sinistre ;
- restituer les véhicules dans l'état où ils ont été remis, avec le même niveau de carburant.

Article 7 – Assurance et responsabilité
Les véhicules sont couverts par l'assurance responsabilité civile d'allbusiness224. Les dommages non couverts, la franchise et les dommages résultant d'une faute grave (conduite sous l'emprise d'alcool, conducteur non autorisé, sortie de la zone convenue) restent à la charge du Partenaire, sauf souscription de l'option de protection totale.

${FIN(c, 8)}`,
  }),

  apporteur: (e, p, c) => ({
    objet: `Protocole de partenariat – apport d'affaires entre allbusiness224 et ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Objet
Le présent protocole a pour objet de définir les conditions dans lesquelles le Partenaire recommande les services de location de véhicules d'allbusiness224 à ses clients, hôtes, voyageurs ou participants, et la rémunération qui lui est due en contrepartie.

Article 2 – Engagements du Partenaire
Le Partenaire s'engage à :
- présenter allbusiness224 à sa clientèle et diffuser les supports de communication qui lui sont remis (brochures, affiches, lien de réservation) ;
- transmettre les demandes de ses clients à allbusiness224 par téléphone, WhatsApp ou e-mail, en précisant son nom pour que la réservation lui soit attribuée ;
- ne pas engager allbusiness224 au-delà des tarifs et conditions publiés.

Article 3 – Engagements d'allbusiness224
allbusiness224 s'engage à :
- traiter en priorité les demandes transmises par le Partenaire et confirmer chaque réservation par écrit ;
- accorder aux clients du Partenaire un accueil et des conditions au moins équivalents à ceux de sa clientèle directe ;
- proposer, à la demande, la livraison et la reprise des véhicules à l'adresse du Partenaire (hôtel, bureau) à Conakry ;
- informer le Partenaire de toute évolution de ses tarifs.

Article 4 – Commission
Pour chaque location réalisée et intégralement payée par un client apporté par le Partenaire, allbusiness224 verse au Partenaire une commission de ${c.commissionPct} % du montant hors carburant, frais supplémentaires et caution.

Une location annulée ou non payée ne donne lieu à aucune commission.

Article 5 – Relevé et paiement des commissions
allbusiness224 adresse au Partenaire, au début de chaque mois, un relevé des locations attribuées le mois précédent. Les commissions sont payées dans un délai de ${c.delaiPaiement} jours à compter de l'envoi du relevé, par virement bancaire ou Mobile Money, sur présentation d'une facture ou d'un reçu du Partenaire.

Article 6 – Indépendance des Parties
Chaque Partie agit en son nom et pour son compte. Le Partenaire n'est ni mandataire ni salarié d'allbusiness224 ; il ne peut conclure de contrat de location au nom d'allbusiness224. Le contrat de location est conclu directement entre allbusiness224 et le client.

${FIN(c, 7)}`,
  }),

  proprietaire: (e, p, c) => ({
    objet: `Protocole de partenariat – mise à disposition de véhicules en gestion par ${p.raisonSociale}`,
    contenu: `${parties(e, p)}

Article 1 – Objet
Le présent protocole a pour objet de définir les conditions dans lesquelles le Partenaire, propriétaire de véhicules, confie ${c.vehicules ? `${c.vehicules} véhicule(s)` : 'un ou plusieurs véhicules'} à allbusiness224, qui les propose à la location à sa clientèle, avec ou sans chauffeur. La liste des véhicules (marque, modèle, immatriculation, kilométrage et état à la remise) figure en annexe et peut être complétée par avenant.

Article 2 – Conditions de remise des véhicules
Le Partenaire remet chaque véhicule avec ses documents en cours de validité : carte grise, assurance, visite technique et, le cas échéant, autorisation de transport. Un état des lieux contradictoire est établi à la remise et à la restitution de chaque véhicule.

Article 3 – Exploitation par allbusiness224
allbusiness224 fixe les tarifs de location, gère les réservations, la relation avec les clients, l'encaissement des loyers et des cautions, et veille au bon usage des véhicules. Elle peut refuser toute location qu'elle juge risquée.

Article 4 – Partage des revenus
Les revenus de location hors taxes, carburant et frais supplémentaires sont répartis à raison de ${c.partageProprietairePct} % pour le Partenaire et ${100 - c.partageProprietairePct} % pour allbusiness224, en rémunération de la gestion commerciale, de l'exploitation et de l'assistance.

allbusiness224 adresse au Partenaire, au début de chaque mois, un relevé détaillé des locations du mois précédent. La part du Partenaire lui est versée dans un délai de ${c.delaiPaiement} jours à compter de l'envoi du relevé.

Article 5 – Entretien, assurance et charges
L'entretien courant (vidanges, pneumatiques, pièces d'usure), le renouvellement de l'assurance et de la visite technique restent à la charge du Partenaire, sauf accord contraire. allbusiness224 peut avancer les frais d'entretien urgents avec l'accord du Partenaire et les déduire de sa part.

Les dommages causés par un client sont pris en charge par la caution du client et l'assurance, selon les conditions générales de location d'allbusiness224. allbusiness224 accompagne le Partenaire dans les démarches auprès de l'assureur.

Article 6 – Disponibilité des véhicules
Le Partenaire peut reprendre un véhicule avec un préavis de quinze (15) jours, sauf pendant une location en cours ou déjà confirmée. allbusiness224 informe le Partenaire de toute immobilisation, panne ou sinistre dans les vingt-quatre (24) heures.

${FIN(c, 7)}`,
  }),
};

/** Génère l'objet et le texte d'un protocole (en français ou en anglais) à partir du modèle, de l'entreprise et du partenaire. */
export function genererProtocole(modele, entreprise, partenaire, conditions, langue = 'fr') {
  const c = { ...DEFAUTS[modele], ...Object.fromEntries(Object.entries(conditions || {}).filter(([, v]) => v !== '' && v != null)) };
  return (langue === 'en' ? MODELES_TEXTE_EN : MODELES_TEXTE)[modele](entreprise, partenaire, c);
}
