// Référencement : balises de tête, données structurées (schema.org) et blocs HTML lisibles sans JavaScript.
// Utilisé par les pages rendues côté serveur (routes/pages.js) et par l'outil qui habille les pages statiques (outils/habiller-pages.js).
// Deux langues : le français à la racine, l'anglais sous /en/ (mêmes chemins), reliées par des balises hreflang.
import { traduireObjet, t } from './traduction.js';

/** Adresse publique de référence ; remplacée au déploiement par URL_PUBLIQUE si elle diffère (voir outils/construire.js). */
export const URL_SITE = 'https://allbusiness224.vercel.app';

export const NOM = 'allbusiness224';
/** Adresse publique du site en production (liens envoyés par SMS, sitemap…). */
export const basePublique = () => (process.env.URL_PUBLIQUE || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : URL_SITE)).replace(/\/$/, '');
export const CONTACT_DEFAUT = {
  adresse: 'Lambanyi, Conakry, Guinée',
  telephone: '+224 622 08 73 73',
  email: 'allbusiness0019@gmail.com',
  horaires: 'Lun.–sam. 8 h – 19 h · dim. 9 h – 13 h',
};
// Villes desservies (location avec chauffeur à l'intérieur du pays)
// Pages publiques statiques à référencer : nom dans le fil d'Ariane
export const PAGES_INDEXEES = {
  'agences.html': 'Agences', 'entreprises.html': 'Entreprises et longue durée', 'contact.html': 'Contact',
  'suivi.html': 'Gérer ma réservation', 'conditions.html': 'Conditions de location', 'confidentialite.html': 'Confidentialité',
};
export const VILLES = ['Conakry', 'Kindia', 'Mamou', 'Labé', 'Kankan', "N'Zérékoré", 'Boké', 'Kamsar', 'Siguiri', 'Fria'];

export const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombre = (n, langue = 'fr') => new Intl.NumberFormat(langue === 'en' ? 'en-GB' : 'fr-FR').format(n).replace(/[\u202f\u00a0]/g, ' ');
export const gnf = (n, langue) => `${nombre(n, langue)} GNF`;
/** JSON sûr à placer dans une balise <script> (aucune fermeture de balise possible). */
export const jsonScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const absolu = (base, chemin) => (/^https?:\/\//.test(chemin) ? chemin : `${base}/${String(chemin).replace(/^\//, '')}`);
/** Adresse d'une page dans une langue : /chemin en français, /en/chemin en anglais. */
export const urlLangue = (base, chemin, langue) => absolu(base, `${langue === 'en' ? 'en/' : ''}${String(chemin).replace(/^\//, '')}`);
const LOCALES = { fr: 'fr_FR', en: 'en_GB' };

/** L'entreprise (AutoRental = agence de location de véhicules) et le site. */
export function grapheEntreprise(base = URL_SITE, contact = CONTACT_DEFAUT, langue = 'fr') {
  const tel = (contact.telephone || CONTACT_DEFAUT.telephone).replace(/\s/g, '');
  return [
    {
      '@type': 'AutoRental',
      '@id': `${base}/#entreprise`,
      name: NOM,
      alternateName: 'ALLBUSINESS224',
      url: urlLangue(base, '', langue),
      logo: `${base}/assets/logo.png`,
      image: `${base}/assets/og.jpg`,
      description: langue === 'en'
        ? 'Car, SUV, pick-up, 4x4 and minibus rental in Guinea, with or without a driver, in Conakry and across the country.'
        : 'Location de voitures, SUV, pick-up, 4x4 et minibus en Guinée, avec ou sans chauffeur, à Conakry et dans tout le pays.',
      telephone: tel,
      email: contact.email || CONTACT_DEFAUT.email,
      address: { '@type': 'PostalAddress', streetAddress: 'Lambanyi, commune de Ratoma', addressLocality: 'Conakry', addressRegion: 'Conakry', addressCountry: 'GN' },
      areaServed: [{ '@type': 'Country', name: langue === 'en' ? 'Guinea' : 'Guinée' }, ...[...new Set(VILLES)].map((v) => ({ '@type': 'City', name: v }))],
      openingHoursSpecification: [
        { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '08:00', closes: '19:00' },
        { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Sunday', opens: '09:00', closes: '13:00' },
      ],
      currenciesAccepted: 'GNF',
      paymentAccepted: langue === 'en' ? 'Cash, bank card, Orange Money, MTN Mobile Money, bank transfer' : 'Espèces, carte bancaire, Orange Money, MTN Mobile Money, virement',
      priceRange: 'GNF',
      knowsLanguage: ['fr', 'en'],
      contactPoint: { '@type': 'ContactPoint', telephone: tel, contactType: 'customer service', areaServed: 'GN', availableLanguage: ['French', 'English'] },
    },
    { '@type': 'WebSite', '@id': `${base}/#site`, url: `${base}/`, name: NOM, inLanguage: ['fr-GN', 'en'], publisher: { '@id': `${base}/#entreprise` } },
  ];
}

/** Fil d'Ariane : [['Accueil', '/'], ['Véhicules', '/vehicules.html'], …] */
export const filAriane = (base, etapes, langue = 'fr') => ({
  '@type': 'BreadcrumbList',
  itemListElement: etapes.map(([nom, chemin], i) => ({ '@type': 'ListItem', position: i + 1, name: nom, item: urlLangue(base, chemin, langue) })),
});

/**
 * Balises de tête d'une page : canonique, Open Graph, Twitter, géolocalisation et données structurées.
 * `chemin` est relatif à la racine ('' pour l'accueil).
 */
export function blocTete({ base = URL_SITE, titre, description, chemin = '', image = 'assets/og.jpg', imageAlt, type = 'website', graphe = [], indexer = true, langue = 'fr' }) {
  const url = urlLangue(base, chemin, langue);
  const img = absolu(base, image);
  if (!indexer) return '<meta name="robots" content="noindex">';
  const lignes = [
    `<link rel="canonical" href="${echapper(url)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<link rel="alternate" hreflang="fr" href="${echapper(urlLangue(base, chemin, 'fr'))}">`,
    `<link rel="alternate" hreflang="en" href="${echapper(urlLangue(base, chemin, 'en'))}">`,
    `<link rel="alternate" hreflang="x-default" href="${echapper(urlLangue(base, chemin, 'fr'))}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="${NOM}">`,
    `<meta property="og:locale" content="${LOCALES[langue]}">`,
    ...Object.entries(LOCALES).filter(([l]) => l !== langue).map(([, loc]) => `<meta property="og:locale:alternate" content="${loc}">`),
    `<meta property="og:url" content="${echapper(url)}">`,
    `<meta property="og:title" content="${echapper(titre)}">`,
    `<meta property="og:description" content="${echapper(description)}">`,
    `<meta property="og:image" content="${echapper(img)}">`,
    ...(image === 'assets/og.jpg' ? ['<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">'] : []),
    `<meta property="og:image:alt" content="${echapper(t(imageAlt || titre, langue))}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${echapper(titre)}">`,
    `<meta name="twitter:description" content="${echapper(description)}">`,
    `<meta name="twitter:image" content="${echapper(img)}">`,
    '<meta name="geo.region" content="GN-C">',
    `<meta name="geo.placename" content="${langue === 'en' ? 'Conakry, Guinea' : 'Conakry, Guinée'}">`,
    `<script type="application/ld+json">${jsonScript({ '@context': 'https://schema.org', '@graph': [...grapheEntreprise(base, CONTACT_DEFAUT, langue), ...traduireObjet(graphe, langue)] })}</script>`,
  ];
  return lignes.join('\n  ');
}

/* ---------- En-tête et pied de page lisibles sans JavaScript (remplacés par ui.js au chargement, même mise en page) ---------- */
const LIENS = [['vehicules.html', 'Nos véhicules'], ['agences.html', 'Agences'], ['entreprises.html', 'Entreprises & longue durée'], ['suivi.html', 'Gérer ma réservation'], ['contact.html', 'Contact']];
const telLien = (n) => `tel:${String(n).replace(/[^\d+]/g, '')}`;
/** Lien vers la même page dans l'autre langue (le serveur et ui.js le pointent vers la page exacte). */
export const basculeLangue = (langue = 'fr', href = langue === 'en' ? '/' : '/en/') => (langue === 'en'
  ? `<a class="bascule-langue" href="${echapper(href)}" hreflang="fr" lang="fr" title="Version française">FR</a>`
  : `<a class="bascule-langue" href="${echapper(href)}" hreflang="en" lang="en" title="English version">EN</a>`);

export function enteteStatique(contact = CONTACT_DEFAUT) {
  return `<div class="bandeau-haut"><div class="conteneur"><span>${echapper(contact.adresse)}</span><span><a href="${telLien(contact.telephone)}">${echapper(contact.telephone)}</a> &nbsp;·&nbsp; ${echapper(contact.horaires)}</span></div></div>
    <header class="entete"><div class="conteneur">
      <a class="logo" href="index.html" aria-label="allbusiness224, accueil"><img src="/assets/logo-symbole.webp" alt="" width="46" height="43"><span>ALLBUSINESS<b>224</b></span></a>
      <nav class="nav" aria-label="Navigation principale">${LIENS.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
      <div class="entete-actions">${basculeLangue()}<a class="btn btn-contour btn-petit" href="connexion.html"><span class="btn-texte">Se connecter</span></a></div>
    </div></header>`;
}

export function piedStatique(contact = CONTACT_DEFAUT) {
  return `<footer class="pied"><div class="conteneur">
      <div class="pied-grille">
        <div><a class="logo" href="index.html"><img src="/assets/logo-symbole.webp" alt="" width="40" height="38"><span>ALLBUSINESS<b>224</b></span></a>
          <p class="petit">Location de véhicules en Guinée : citadines, berlines, SUV, pick-up, 4x4 et minibus, avec ou sans chauffeur, à Conakry et dans tout le pays.</p></div>
        <div><h4>Louer</h4><ul><li><a href="vehicules.html">Toute la flotte</a></li><li><a href="vehicules.html?categorie=pick-up">Location de pick-up</a></li><li><a href="vehicules.html?categorie=4x4">Location de 4x4</a></li><li><a href="vehicules.html?chauffeur=1">Location avec chauffeur</a></li><li><a href="vehicules.html?categorie=minibus">Minibus et groupes</a></li><li><a href="vehicules.html?categorie=prestige">Mariages et cérémonies</a></li></ul></div>
        <div><h4>allbusiness224</h4><ul><li><a href="entreprises.html">Entreprises et mines</a></li><li><a href="agences.html">Nos agences</a></li><li><a href="suivi.html">Gérer ma réservation</a></li><li><a href="conditions.html">Conditions de location</a></li><li><a href="confidentialite.html">Confidentialité</a></li></ul></div>
        <div><h4>Nous joindre</h4><address><ul>
          <li class="contact-ligne"><a href="${telLien(contact.telephone)}">${echapper(contact.telephone)}</a></li>
          <li class="contact-ligne"><a href="mailto:${echapper(contact.email)}">${echapper(contact.email)}</a></li>
          <li class="contact-ligne"><span>${echapper(contact.adresse)}</span></li>
          <li class="contact-ligne"><span>${echapper(contact.horaires)}</span></li></ul></address></div>
      </div>
      <div class="pied-bas"><span>© allbusiness224 — Tous droits réservés.</span><span>Prix en francs guinéens (GNF), toutes taxes comprises.</span></div>
    </div></footer>`;
}
