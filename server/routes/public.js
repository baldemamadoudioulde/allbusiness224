import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { ErreurHttp } from '../lib/outils.js';
import { contactPublic, grilleTarifs, reglagesSms, parametres } from '../lib/parametres.js';
import { DEGRESSIF, LIBELLES_OPTIONS, calculerDevis } from '../lib/tarifs.js';
import { SELECT_VEHICULE, STATUTS_ACTIFS, vehiculePublic, reservationPublique, SELECT_RESERVATION } from '../lib/flotte.js';
import { schemaDevis, preparer, estLibre } from '../lib/reservation.js';
import { valider, texte, texteFacultatif, telephone, emailFacultatif, dateHeure } from '../lib/validation.js';
import { limiter } from '../lib/limites.js';
import { envoyerSms } from '../lib/sms.js';

export const routesPubliques = Router();

// Réponses publiques peu changeantes : courte mise en cache sur le CDN
const cachePublic = (res, s = 60) => res.set('Cache-Control', `public, max-age=0, s-maxage=${s}, stale-while-revalidate=300`);

routesPubliques.get('/contact', async (_req, res) => {
  cachePublic(res);
  res.json({ contact: await contactPublic() });
});

/** Véhicule choisi par l'administration pour la page d'accueil, s'il est disponible (sinon null). */
async function vehiculeALaUne() {
  const id = Number((await parametres())['accueil.vehicule_une']) || 0;
  if (!id) return null;
  const { rows: [v] } = await query(`${SELECT_VEHICULE} WHERE v.id = $1 AND v.statut = 'disponible'`, [id]);
  return v ? vehiculePublic(v) : null;
}

/** Référentiel : agences, catégories, services et leurs prix. */
routesPubliques.get('/referentiel', async (_req, res) => {
  const [{ rows: agences }, { rows: categories }, tarifs, une] = await Promise.all([
    query('SELECT id, nom, ville, adresse, telephone, horaires, aeroport FROM agences WHERE active ORDER BY ordre, nom'),
    query(`SELECT c.id, c.nom, c.description, c.age_minimum AS "ageMinimum", c.permis_annees AS "permisAnnees",
                  min(v.prix_jour)::int AS "prixDepuis", count(v.id)::int AS "nbVehicules"
             FROM categories c LEFT JOIN vehicules v ON v.categorie_id = c.id AND v.statut = 'disponible'
            GROUP BY c.id ORDER BY c.ordre`),
    grilleTarifs(),
    vehiculeALaUne(),
  ]);
  cachePublic(res);
  res.json({ agences, categories, tarifs, degressif: DEGRESSIF, options: LIBELLES_OPTIONS, une });
});

const schemaRecherche = z.object({
  agence: z.string().max(40).optional(),
  debut: dateHeure.optional(),
  fin: dateHeure.optional(),
  categorie: z.string().max(200).optional(),
  transmission: z.enum(['manuelle', 'automatique']).optional(),
  places: z.coerce.number().int().min(2).max(35).optional(),
  prixMax: z.coerce.number().int().min(0).optional(),
  quatreRoues: z.literal('1').optional(),
  tri: z.enum(['recommande', 'prix', 'prix_desc', 'places']).default('recommande'),
  retour: z.string().max(40).optional(),
  zone: z.enum(['conakry', 'interieur']).default('conakry'),
  chauffeur: z.literal('1').optional(),
});

routesPubliques.get('/vehicules', async (req, res) => {
  const f = valider(schemaRecherche, req.query);
  const params = [];
  const cond = [`v.statut = 'disponible'`];
  const p = (val) => { params.push(val); return `$${params.length}`; };
  if (f.agence) cond.push(`a.ville = (SELECT ville FROM agences WHERE id = ${p(f.agence)})`);   // véhicules de la même ville
  if (f.categorie) cond.push(`v.categorie_id = ANY(${p(f.categorie.split(',').slice(0, 10))})`);
  if (f.transmission) cond.push(`v.transmission = ${p(f.transmission)}`);
  if (f.places) cond.push(`v.places >= ${p(f.places)}`);
  if (f.prixMax) cond.push(`v.prix_jour <= ${p(f.prixMax)}`);
  if (f.quatreRoues) cond.push('v.quatre_roues');
  let dispo = 'true AS disponible';
  if (f.debut && f.fin && f.fin > f.debut) {
    dispo = `NOT EXISTS (SELECT 1 FROM reservations r WHERE r.vehicule_id = v.id AND r.statut = ANY(${p(STATUTS_ACTIFS)})
               AND r.periode && tstzrange(${p(f.debut)}::timestamptz, ${p(f.fin)}::timestamptz + interval '2 hours', '[)')) AS disponible`;
  }
  const tri = { recommande: 'vedette DESC, categorie_ordre, prix_jour', prix: 'prix_jour, categorie_ordre', prix_desc: 'prix_jour DESC', places: 'places DESC, prix_jour' }[f.tri];
  const { rows } = await query(`SELECT * FROM (${SELECT_VEHICULE.replace('SELECT v.*', `SELECT v.*, ${dispo}`)} WHERE ${cond.join(' AND ')}) x
    ORDER BY disponible DESC, ${tri}, id`, params);
  // Prix total de la période pour chaque véhicule, calculé par le même moteur que le devis
  let devisDe = () => null;
  if (f.debut && f.fin && f.fin > f.debut) {
    const { rows: ag } = await query('SELECT id, ville FROM agences WHERE id = ANY($1)', [[f.agence || '', f.retour || f.agence || '']]);
    const depart = ag.find((a) => a.id === f.agence), retour = ag.find((a) => a.id === (f.retour || f.agence));
    const t = await grilleTarifs();
    devisDe = (v) => {
      const d = calculerDevis(v, { debut: f.debut, fin: f.fin, zone: f.zone, avecChauffeur: !!f.chauffeur, options: [], agenceDepart: depart, agenceRetour: retour }, t);
      return { jours: d.jours, total: d.total, prixMoyenJour: d.prixMoyenJour, caution: d.caution, avecChauffeur: d.avecChauffeur, remisePct: d.remisePct };
    };
  }
  res.json({ vehicules: rows.map((v) => ({ ...vehiculePublic(v), devis: devisDe(v) })) });
});

routesPubliques.get('/vehicules/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ErreurHttp(404, 'Véhicule introuvable.');
  const { rows: [v] } = await query(`${SELECT_VEHICULE} WHERE v.id = $1 AND v.statut <> 'retire'`, [id]);
  if (!v) throw new ErreurHttp(404, 'Véhicule introuvable.');
  const { rows: similaires } = await query(`${SELECT_VEHICULE} WHERE v.categorie_id = $1 AND v.id <> $2 AND v.statut = 'disponible' ORDER BY v.vedette DESC, v.prix_jour LIMIT 3`, [v.categorie_id, v.id]);
  res.json({ vehicule: { ...vehiculePublic(v), enMaintenance: v.statut === 'maintenance' }, similaires: similaires.map(vehiculePublic) });
});

/** Devis : prix détaillé et disponibilité pour une période et des options. */
routesPubliques.post('/devis', async (req, res) => {
  const d = valider(schemaDevis, req.body);
  const { vehicule, devis } = await preparer(d);
  const disponible = vehicule.statut === 'disponible' && await estLibre(vehicule.id, d.debut, d.fin);
  res.json({ devis, disponible });
});

/** Suivi d'une réservation sans compte : référence + téléphone du titulaire ou du conducteur. */
routesPubliques.get('/suivi', async (req, res) => {
  const d = valider(z.object({ reference: z.string().trim().toUpperCase().max(20), telephone }), req.query);
  await limiter(`suivi:${req.ip}`, 20, 15);
  const { rows: [r] } = await query(`${SELECT_RESERVATION} WHERE r.reference = $1 AND (u.telephone = $2 OR r.conducteur_telephone = $2)`, [d.reference, d.telephone]);
  if (!r) throw new ErreurHttp(404, 'Aucune réservation ne correspond à cette référence et à ce numéro.');
  const p = reservationPublique(r);
  delete p.client; delete p.conducteur; delete p.vehicule.immatriculation;
  res.json({ reservation: p });
});

/** Demande de devis entreprise / longue durée, ou message de contact. */
const schemaDemande = z.object({
  type: z.enum(['entreprise', 'contact']),
  nom: texte(2, 120),
  entreprise: texteFacultatif(160),
  telephone,
  email: emailFacultatif,
  besoin: texteFacultatif(80),
  vehicules: z.coerce.number().int().min(1).max(500).optional().nullable(),
  duree: texteFacultatif(80),
  message: texte(10, 3000, 'Décrivez votre besoin en quelques mots (10 caractères au moins).'),
});
routesPubliques.post('/demandes', async (req, res) => {
  await limiter(`demande:${req.ip}`, 6, 60, 'Plusieurs demandes ont déjà été envoyées. Appelez-nous pour un besoin urgent.');
  const d = valider(schemaDemande, req.body);
  await query(`INSERT INTO demandes (type, nom, entreprise, telephone, email, besoin, vehicules, duree, message) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [d.type, d.nom, d.entreprise, d.telephone, d.email, d.besoin, d.vehicules ?? null, d.duree, d.message]);
  const { telephoneEquipe } = await reglagesSms();
  if (telephoneEquipe) await envoyerSms(telephoneEquipe, `allbusiness224 : nouvelle demande ${d.type === 'entreprise' ? 'entreprise' : 'de contact'} de ${d.nom}${d.entreprise ? ` (${d.entreprise})` : ''}, ${d.telephone}.`, 'demande');
  res.status(201).json({ ok: true });
});
