// Tâche planifiée Vercel (privée : seule la plateforme peut l'appeler) — rappels push avant départ et retour.
// Déclarée dans vercel.json (« schedules »), exécutée toutes les heures.
import { handleSchedule } from '@vercel/schedules';
import { envoyerRappels } from '../server/lib/rappels.js';

export const POST = handleSchedule(async (m) => {
  const bilan = await envoyerRappels();
  console.log(`Rappels ${m.executionId} : ${bilan.departs} départ(s), ${bilan.retours} retour(s)`);
});
