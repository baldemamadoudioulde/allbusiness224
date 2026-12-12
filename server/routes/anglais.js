// Version anglaise du site : /en/<page> sert la même page que /<page>, traduite (voir lib/traduction.js).
// Les pages rendues par le serveur (accueil, véhicules, fiche) passent par routes/pages.js avec la langue « en » ;
// les autres pages publiques sont lues dans public/ et traduites ici. L'administration reste en français.
import { readFileSync, readdirSync } from 'node:fs';
import { Router } from 'express';
import { routesPages } from './pages.js';
import { blocTete, filAriane, PAGES_INDEXEES, URL_SITE } from '../lib/seo.js';
import { t } from '../lib/traduction.js';

export const routesAnglais = Router();
const BASE = (process.env.URL_PUBLIQUE || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : URL_SITE)).replace(/\/$/, '');

const PUBLIC = new URL('../../public/', import.meta.url);
const PAGES = new Map();   // nom → HTML, lu une fois par instance
const STATIQUES = new Set(readdirSync(PUBLIC).filter((n) => n.endsWith('.html') && n !== 'admin.html'));

// /en sans barre finale : les liens relatifs de la page partiraient vers la version française
routesAnglais.use((req, res, next) => {
  const [chemin, requete] = req.originalUrl.split('?');
  if (chemin === '/en') return res.redirect(301, `/en/${requete ? `?${requete}` : ''}`);
  next();
});
// Fichiers sans version anglaise : renvoyés vers l'adresse unique
routesAnglais.get(['/admin.html', '/sitemap.xml', '/llms.txt', '/robots.txt'], (req, res) => res.redirect(301, req.path));

routesAnglais.use((_req, res, next) => {
  res.locals.langue = 'en';
  res.set('Content-Language', 'en');
  next();
});
routesAnglais.use(routesPages);

const attribut = (html, re) => (html.match(re) || [])[1]?.replace(/&amp;/g, '&').replace(/&#39;/g, "'");

routesAnglais.get('/:page', (req, res, next) => {
  const page = req.params.page;
  if (!STATIQUES.has(page)) return next();
  if (!PAGES.has(page)) PAGES.set(page, readFileSync(new URL(page, PUBLIC), 'utf8'));
  let html = PAGES.get(page);
  // Balises de tête en anglais (adresse canonique /en/…, Open Graph, données structurées)
  if (PAGES_INDEXEES[page]) {
    const titre = t(attribut(html, /<title>([^<]*)<\/title>/), 'en');
    const description = t(attribut(html, /<meta name="description" content="([^"]*)">/), 'en');
    const tete = blocTete({ base: BASE, titre, description, chemin: page, langue: 'en',
      graphe: [filAriane(BASE, [['Home', 'en/'], [t(PAGES_INDEXEES[page], 'en'), `en/${page}`]])] });
    html = html.replace(/<!-- seo:debut -->[\s\S]*?<!-- seo:fin -->/, `<!-- seo:debut -->\n  ${tete}\n  <!-- seo:fin -->`);
  }
  res.set('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400');
  res.type('html').send(html);   // traduit par routes/pages.js (même chaîne de réponse)
});
