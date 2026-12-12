import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import { chargerUtilisateur } from './lib/sessions.js';
import { ErreurHttp } from './lib/outils.js';
import { routesAuth } from './routes/auth.js';
import { routesPubliques } from './routes/public.js';
import { routesReservations } from './routes/reservations.js';
import { routesAdmin } from './routes/admin.js';
import { routesDocumentsAdmin, routesDocumentsPublics } from './routes/documents.js';
import { routesPages } from './routes/pages.js';
import { routesAnglais } from './routes/anglais.js';
import { routesPush } from './routes/push.js';

export function creerApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);   // Vercel : adresse IP réelle du visiteur (limitation des tentatives)
  app.use(helmet({ contentSecurityPolicy: false }));   // la CSP des pages est posée dans vercel.json / serveur-local.js
  app.use(cookieParser());
  app.use(express.json({ limit: '60kb' }));

  const api = express.Router();
  // Protection CSRF : toute écriture doit porter l'en-tête X-AB224, qu'un autre site ne peut pas ajouter sans autorisation CORS
  api.use((req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-AB224') !== '1') throw new ErreurHttp(403, 'Requête refusée.');
    next();
  });
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(chargerUtilisateur);
  api.get('/sante', (_req, res) => res.json({ ok: true }));
  api.use('/auth', routesAuth);
  api.use('/reservations', routesReservations);
  api.use('/admin', routesDocumentsAdmin);   // factures et protocoles de partenariat
  api.use('/admin', routesAdmin);
  api.use('/documents', routesDocumentsPublics);
  api.use('/push', routesPush);   // notifications sur téléphone, tablette et ordinateur   // lien envoyé au client ou au partenaire
  api.use('/', routesPubliques);
  api.use((_req, _res) => { throw new ErreurHttp(404, 'Adresse inconnue.'); });
  app.use('/api', api);
  // Pages rendues par le serveur (référencement) : accueil, véhicules, fiche, sitemap.xml, llms.txt
  app.use('/en', routesAnglais);   // version anglaise (mêmes pages, traduites)
  app.use(routesPages);

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    res.set('Cache-Control', 'no-store');   // une erreur ne doit jamais rester en cache
    if (err instanceof ErreurHttp) return res.status(err.statut).json({ erreur: err.message, champs: err.details });
    if (err instanceof ZodError) return res.status(400).json({ erreur: 'Données invalides.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'Données invalides.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'Envoi trop volumineux.' });
    console.error(`${req.method} ${req.originalUrl}`, err);
    res.status(500).json({ erreur: 'Une erreur est survenue. Réessayez dans un instant.' });
  });
  return app;
}
