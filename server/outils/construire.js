// Préparation des pages au déploiement (npm run vercel-build) :
//  1. empreinte du contenu ajoutée aux adresses des CSS et JS (css/style.css?v=3f2a…) : les navigateurs les gardent
//     en cache un an (vercel.json) et reçoivent la nouvelle version dès qu'un fichier change ;
//  2. adresse publique du site (URL_PUBLIQUE, ex. un nom de domaine) reportée dans les balises canoniques et robots.txt.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { URL_SITE } from '../lib/seo.js';

const PUBLIC = new URL('../../public/', import.meta.url);
const PAGES = new URL('../pages/', import.meta.url);
const empreinte = (chemin) => createHash('sha256').update(readFileSync(new URL(chemin, PUBLIC))).digest('hex').slice(0, 10);
const urlPublique = (process.env.URL_PUBLIQUE || '').replace(/\/$/, '');

let n = 0;
for (const dossier of [PUBLIC, PAGES]) {
  for (const f of readdirSync(dossier).filter((x) => x.endsWith('.html') || x === 'robots.txt')) {
    const url = new URL(f, dossier);
    let t = readFileSync(url, 'utf8');
    const avant = t;
    t = t.replace(/(href|src)="\/((?:css|js)\/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"/g, (_m, a, chemin) => `${a}="/${chemin}?v=${empreinte(chemin)}"`);
    if (urlPublique && urlPublique !== URL_SITE) t = t.split(URL_SITE).join(urlPublique);
    if (t !== avant) { writeFileSync(url, t); n++; }
  }
}
// Service worker : la version change avec les fichiers du site, ce qui renouvelle le cache de l'application installée
{
  const h = createHash('sha256');
  for (const d of ['css', 'js']) for (const f of readdirSync(new URL(`${d}/`, PUBLIC)).sort()) h.update(readFileSync(new URL(`${d}/${f}`, PUBLIC)));
  h.update(readFileSync(new URL('hors-ligne.html', PUBLIC)));
  const sw = new URL('sw.js', PUBLIC);
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = '${h.digest('hex').slice(0, 10)}';`));
}
console.log(`Pages préparées : ${n} fichier(s), adresse ${urlPublique || URL_SITE}`);
