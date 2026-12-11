// Habille les pages HTML pour les moteurs de recherche et les assistants IA (npm run pages) :
//  - balises de tête (canonique, Open Graph, données structurées) des pages statiques publiques ;
//  - en-tête et pied de page écrits dans le HTML, lisibles sans JavaScript (ui.js les remplace au chargement).
// À relancer après avoir modifié l'en-tête, le pied de page ou les informations de l'entreprise (server/lib/seo.js).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { blocTete, enteteStatique, piedStatique, filAriane, URL_SITE } from '../lib/seo.js';

const PUBLIC = new URL('../../public/', import.meta.url);
const PAGES = new URL('../pages/', import.meta.url);

// Pages publiques statiques à référencer : nom dans le fil d'Ariane
const INDEXEES = {
  'agences.html': 'Agences', 'entreprises.html': 'Entreprises et longue durée', 'contact.html': 'Contact',
  'suivi.html': 'Gérer ma réservation', 'conditions.html': 'Conditions de location', 'confidentialite.html': 'Confidentialité',
};

const attribut = (html, re) => (html.match(re) || [])[1]?.replace(/&amp;/g, '&');

function habiller(html, fichier, dynamique) {
  // En-tête et pied de page statiques
  html = html.replace(/<div id="entete">(?:<!--e-->[\s\S]*?<!--\/e-->)?<\/div>/, `<div id="entete"><!--e-->${enteteStatique()}<!--/e--></div>`);
  html = html.replace(/<div id="pied">(?:<!--p-->[\s\S]*?<!--\/p-->)?<\/div>/, `<div id="pied"><!--p-->${piedStatique()}<!--/p--></div>`);
  // Balises de tête : les pages rendues par le serveur reçoivent les leurs à chaque requête (routes/pages.js)
  html = html.replace(/\n {2}<!-- seo:debut -->[\s\S]*?<!-- seo:fin -->/, '').replace(/\n {2}<meta name="robots" content="noindex">/, '');
  let bloc;
  if (dynamique) bloc = '';
  else if (INDEXEES[fichier]) {
    bloc = blocTete({
      titre: attribut(html, /<title>([^<]*)<\/title>/),
      description: attribut(html, /<meta name="description" content="([^"]*)">/),
      chemin: fichier,
      graphe: [filAriane(URL_SITE, [['Accueil', '/'], [INDEXEES[fichier], fichier]])],
    });
  } else bloc = blocTete({ indexer: false });
  return html.replace(/(<meta name="description" content="[^"]*">)/, `$1\n  <!-- seo:debut -->${bloc ? `\n  ${bloc}\n  ` : ''}<!-- seo:fin -->`);
}

for (const [dossier, dynamique] of [[PUBLIC, false], [PAGES, true]]) {
  for (const f of readdirSync(dossier).filter((n) => n.endsWith('.html'))) {
    const url = new URL(f, dossier);
    const avant = readFileSync(url, 'utf8');
    const apres = habiller(avant, f, dynamique);
    if (apres !== avant) { writeFileSync(url, apres); console.log(`habillée : ${f}`); }
  }
}
