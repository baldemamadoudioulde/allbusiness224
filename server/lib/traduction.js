// Version anglaise du site, servie sous /en/ : traduction des pages HTML avec le catalogue partagé avec le navigateur
// (public/js/i18n.js). Le serveur traduit le HTML envoyé, pour que les moteurs de recherche et les assistants IA
// lisent la page anglaise sans exécuter de JavaScript ; i18n.js traduit ensuite ce que les scripts ajoutent.
import '../../public/js/i18n.js';

const I18N = globalThis.AB_I18N;
export const LANGUES = ['fr', 'en'];

/** Texte traduit, ou le texte d'origine s'il manque au catalogue (français : inchangé). */
export const t = (texte, langue) => (langue && langue !== 'fr' ? I18N.traduire(texte, langue, true) : texte);

const ENTITES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const decoder = (s) => s.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITES[e]);
const encoder = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/ /g, '&nbsp;');
const encoderAttr = (s) => encoder(s).replace(/"/g, '&quot;');

const ATTRIBUTS = /(\s(?:placeholder|aria-label|title|alt|label|content)=")([^"]*)(")/g;
const META_TRADUITES = /<meta (?:name="description"|property="og:(?:title|description|image:alt)"|name="twitter:(?:title|description)")/;

function traduireSegment(texte, langue) {
  if (!/[A-Za-zÀ-ÿ]/.test(texte)) return texte;
  const r = I18N.traduire(decoder(texte), langue);
  return r == null ? texte : encoder(r);
}

function traduireBalise(balise, langue) {
  if (!/\s(?:placeholder|aria-label|title|alt|label|content)="/.test(balise)) return balise;
  // content n'est traduit que dans les balises meta de description et de partage
  const meta = balise.startsWith('<meta');
  if (meta && !META_TRADUITES.test(balise)) return balise;
  return balise.replace(ATTRIBUTS, (m, avant, valeur, apres) => {
    if (avant.includes('content') && !meta) return m;
    const r = I18N.traduire(decoder(valeur), langue);
    return r == null ? m : avant + encoderAttr(r) + apres;
  });
}

/** Traduit un document HTML : textes entre les balises (hors script, style, textarea) et attributs lisibles. */
export function traduireHtml(html, langue) {
  if (!langue || langue === 'fr') return html;
  let sortie = '', i = 0;
  const re = /<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]+>/gi;
  let m;
  while ((m = re.exec(html))) {
    sortie += traduireSegment(html.slice(i, m.index), langue);
    const bloc = m[0];
    if (m[1]) sortie += bloc.replace(/^<[^>]+>/, (b) => traduireBalise(b, langue));   // balise ouvrante seulement
    else if (bloc.startsWith('<!--')) sortie += bloc;
    else sortie += traduireBalise(bloc, langue);
    i = m.index + bloc.length;
  }
  sortie += traduireSegment(html.slice(i), langue);
  return sortie.replace(/<html lang="fr">/, `<html lang="${langue}">`);
}

// Clés des données structurées qui portent un texte lisible (les autres sont des adresses, codes ou identifiants)
const CLES_TEXTE = new Set(['name', 'description', 'text', 'category', 'unitText', 'alternateName', 'paymentAccepted', 'streetAddress', 'availableLanguage']);
/** Traduit les textes d'un graphe schema.org (copie). */
export function traduireObjet(o, langue, cle = '') {
  if (!langue || langue === 'fr') return o;
  if (Array.isArray(o)) return o.map((x) => traduireObjet(x, langue, cle));
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, traduireObjet(v, langue, k)]));
  if (typeof o === 'string' && CLES_TEXTE.has(cle)) return t(o, langue);
  return o;
}
