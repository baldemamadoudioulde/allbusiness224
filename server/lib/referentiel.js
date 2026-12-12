// Référentiel public : agences, catégories (avec le prix de départ), tarifs des services et véhicule à la une.
import { query } from '../db.js';
import { grilleTarifs, parametres, tauxDevises } from './parametres.js';
import { DEGRESSIF, LIBELLES_OPTIONS } from './tarifs.js';
import { SELECT_VEHICULE, vehiculePublic } from './flotte.js';

/** Véhicule choisi par l'administration pour la page d'accueil, s'il est disponible (sinon null). */
async function vehiculeALaUne() {
  const id = Number((await parametres())['accueil.vehicule_une']) || 0;
  if (!id) return null;
  const { rows: [v] } = await query(`${SELECT_VEHICULE} WHERE v.id = $1 AND v.statut = 'disponible'`, [id]);
  return v ? vehiculePublic(v) : null;
}

export async function lireReferentiel() {
  const [{ rows: agences }, { rows: categories }, tarifs, une, devises] = await Promise.all([
    query('SELECT id, nom, ville, adresse, telephone, horaires, aeroport FROM agences WHERE active ORDER BY ordre, nom'),
    query(`SELECT c.id, c.nom, c.description, c.age_minimum AS "ageMinimum", c.permis_annees AS "permisAnnees",
                  min(v.prix_jour)::int AS "prixDepuis", count(v.id)::int AS "nbVehicules"
             FROM categories c LEFT JOIN vehicules v ON v.categorie_id = c.id AND v.statut = 'disponible'
            GROUP BY c.id ORDER BY c.ordre`),
    grilleTarifs(),
    vehiculeALaUne(),
    tauxDevises(),
  ]);
  return { agences, categories, tarifs, degressif: DEGRESSIF, options: LIBELLES_OPTIONS, une, devises };
}
