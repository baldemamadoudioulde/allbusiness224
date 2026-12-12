// Pages rendues par le serveur pour le référencement (Google, Bing) et les assistants IA (ChatGPT, Claude, Perplexity…),
// qui lisent le HTML sans exécuter le JavaScript : accueil, liste des véhicules, fiche véhicule, sitemap.xml et llms.txt.
// Le gabarit (server/pages/*.html) reçoit le contenu réel ; le script de la page le remplace ensuite par la version interactive.
import { readFileSync } from 'node:fs';
import { Router } from 'express';
import { query } from '../db.js';
import { lireReferentiel } from '../lib/referentiel.js';
import { contactPublic } from '../lib/parametres.js';
import { SELECT_VEHICULE, vehiculePublic } from '../lib/flotte.js';
import { CSP } from '../securite.js';
import { blocTete, filAriane, echapper, gnf as gnfFr, jsonScript, urlLangue, basculeLangue, URL_SITE, NOM, VILLES, CONTACT_DEFAUT } from '../lib/seo.js';
import { traduireHtml, t } from '../lib/traduction.js';

export const routesPages = Router();
// Langue de la page : français, ou anglais quand la requête arrive par /en/ (routes/anglais.js).
// Le HTML envoyé est traduit si besoin, et le lien FR/EN de l'en-tête pointe vers la même page dans l'autre langue.
routesPages.use((req, res, next) => {
  res.set('Content-Security-Policy', CSP);   // mêmes en-têtes de sécurité que les pages statiques (posés aussi par vercel.json en ligne)
  const langue = res.locals.langue || 'fr';
  const chemin = req.url.replace(/^\//, '');
  const envoyer = res.send.bind(res);
  res.send = (corps) => {
    if (typeof corps === 'string' && /html/.test(res.get('Content-Type') || '')) {
      corps = traduireHtml(corps, langue).replace(/<a class="bascule-langue"[^>]*>[^<]*<\/a>/,
        basculeLangue(langue, langue === 'en' ? `/${chemin}` : `/en/${chemin}`));
    }
    return envoyer(corps);
  };
  next();
});
const langueDe = (res) => res.locals.langue || 'fr';
const gnf = (n) => gnfFr(n);

const BASE = (process.env.URL_PUBLIQUE || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : URL_SITE)).replace(/\/$/, '');

const lire = (nom) => readFileSync(new URL(`../pages/${nom}`, import.meta.url), 'utf8');
const GABARITS = { accueil: lire('index.html'), liste: lire('vehicules.html'), fiche: lire('vehicule.html') };

const TRANSMISSION = { automatique: 'Automatique', manuelle: 'Manuelle' };
const CARBURANT = { essence: 'Essence', diesel: 'Diesel', hybride: 'Hybride', electrique: 'Électrique' };
// Noms anglais des catégories pour les titres (le reste passe par le catalogue de traduction)
const EN_CATEGORIES = { economique: 'Economy car', berline: 'Sedan', suv: 'SUV', 'pick-up': '4x4 pick-up', '4x4': 'Off-road 4x4', minibus: 'Minibus', prestige: 'Prestige car' };
const kmLib = (v) => (v.kmInclusJour ? `${v.kmInclusJour} km/jour inclus` : 'Kilométrage illimité');

// Courte mise en cache sur le CDN ; au-delà, la page est resservie pendant sa mise à jour en arrière-plan
const cachePage = (res, s = 120) => res.set('Cache-Control', `public, max-age=0, s-maxage=${s}, stale-while-revalidate=86400`);

/** Remplace le titre, la description et le bloc de tête du gabarit, et ajoute les données embarquées. */
function rendre(html, { titre, description, tete, donnees }) {
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${echapper(titre)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${echapper(description)}">`)
    .replace(/<!-- seo:debut -->[\s\S]*?<!-- seo:fin -->/, `<!-- seo:debut -->\n  ${tete}\n  <!-- seo:fin -->`);
  // Données lues par store.js : placées avant les scripts, qui s'exécutent dès leur balise
  if (donnees) html = html.replace('<script src="/js/store.js', `<script type="application/json" id="ab224-referentiel">${jsonScript(donnees)}</script>\n  <script src="/js/store.js`);
  return html;
}
/** Remplace le contenu d'un élément repéré par son id : du texte, éventuellement dans un indicateur « chargement ». */
const remplirElement = (html, id, contenu) => html.replace(
  new RegExp(`(<(\\w+)[^>]*\\bid="${id}"[^>]*>)(?:<div class="chargement">[^<]*</div>|[^<])*(</\\2>)`),
  (_m, ouv, _b, ferm) => `${ouv}${contenu}${ferm}`);

const offreJour = (prix, url, disponible = true, langue = 'fr') => ({
  '@type': 'Offer', url, price: prix, priceCurrency: 'GNF', availability: `https://schema.org/${disponible ? 'InStock' : 'OutOfStock'}`,
  businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut', seller: { '@id': `${BASE}/#entreprise` },
  priceSpecification: { '@type': 'UnitPriceSpecification', price: prix, priceCurrency: 'GNF', unitCode: 'DAY', unitText: langue === 'en' ? 'day' : 'jour' },
});

function vehiculeLd(v, langue = 'fr') {
  const url = urlLangue(BASE, `vehicule.html?id=${v.id}`, langue);
  return {
    '@type': ['Product', 'Car'], '@id': `${url}#vehicule`, name: `${v.marque} ${v.modele}`, url,
    brand: { '@type': 'Brand', name: v.marque }, model: v.modele, vehicleModelDate: String(v.annee), color: v.couleur || undefined,
    category: v.categorie.nom, image: v.photo ? (v.photo.startsWith('http') ? v.photo : `${BASE}/${v.photo.replace(/^\//, '')}`) : undefined,
    description: v.description || (langue === 'en' ? `${v.marque} ${v.modele} for rent in Guinea.` : `${v.marque} ${v.modele} à louer en Guinée (${v.categorie.nom}).`),
    seatingCapacity: v.places, numberOfDoors: v.portes, vehicleTransmission: TRANSMISSION[v.transmission],
    fuelType: CARBURANT[v.carburant] || v.carburant, driveWheelConfiguration: v.quatreRoues ? 'https://schema.org/FourWheelDriveConfiguration' : undefined,
    offers: offreJour(v.prixJour, url, !v.enMaintenance, langue),
  };
}

const imageVehicule = (v, attrs = 'loading="lazy"') => (v.photo ? `<img src="${echapper(v.photo)}" alt="${echapper(`${v.marque} ${v.modele}`)}" ${attrs}>` : '');

function carteServeur(v, langue) {
  const gnf = (n) => gnfFr(n, langue);
  const lien = `vehicule.html?id=${v.id}`;
  return `<article class="carte-vehicule">
      <a class="visuel" href="${lien}" tabindex="-1">${imageVehicule(v)}<span class="etiquette-coin badge gris">${echapper(v.categorie.nom)}</span></a>
      <div class="infos"><h3><a href="${lien}">${echapper(v.marque)} ${echapper(v.modele)}</a></h3>
        <div class="ou-similaire">ou similaire · ${v.annee} · ${echapper(v.agence.nom)}</div>
        <ul class="caracteristiques"><li>${v.places} places</li><li>${TRANSMISSION[v.transmission]}</li><li>${CARBURANT[v.carburant] || ''}</li>${v.climatisation ? '<li>Climatisée</li>' : ''}${v.quatreRoues ? '<li>4x4</li>' : ''}<li>${kmLib(v)}</li></ul></div>
      <div class="prix"><div class="montant">${gnf(v.prixJour)} <small>/ jour</small></div><a class="btn btn-principal" href="${lien}">Choisir</a></div>
    </article>`;
}

async function contact() {
  try { return { ...CONTACT_DEFAUT, ...(await contactPublic()) }; } catch { return CONTACT_DEFAUT; }
}

/* ---------- Accueil ---------- */
const QUESTIONS = [...GABARITS.accueil.matchAll(/<details><summary>([\s\S]*?)<\/summary><div>([\s\S]*?)<\/div><\/details>/g)]
  .map(([, q, r]) => ({ '@type': 'Question', name: q.replace(/&#39;/g, "'"), acceptedAnswer: { '@type': 'Answer', text: r.replace(/&#39;/g, "'") } }));
const PHOTOS_CATEGORIES = ['economique', 'berline', 'suv', 'pick-up', '4x4', 'minibus', 'prestige'];

routesPages.get(['/', '/index.html'], async (_req, res) => {
  let html = GABARITS.accueil;
  const langue = langueDe(res), en = langue === 'en';
  const gnf = (n) => gnfFr(n, langue);
  const titre = en
    ? 'Car rental in Guinea (Conakry) — 4x4, pick-up, minibus, with driver | allbusiness224'
    : 'Location de voiture en Guinée (Conakry) — 4x4, pick-up, minibus, avec chauffeur | allbusiness224';
  const description = en
    ? 'Rent a car, an SUV, a Hilux pick-up, a Land Cruiser 4x4 or a minibus in Conakry and across Guinea, with or without a driver. Prices shown in GNF, online booking, Orange Money and MTN MoMo payment.'
    : 'Louez une voiture, un SUV, un pick-up Hilux, un 4x4 Land Cruiser ou un minibus à Conakry et dans toute la Guinée, avec ou sans chauffeur. Prix en GNF affichés, réservation en ligne, paiement Orange Money et MTN MoMo.';
  let ref = null;
  try { ref = await lireReferentiel(); } catch (e) { console.error('Accueil : référentiel indisponible', e.message); }
  const graphe = [{ '@type': 'FAQPage', '@id': `${urlLangue(BASE, '', langue)}#faq`, mainEntity: QUESTIONS }];
  if (ref) {
    const cats = ref.categories.filter((c) => c.nbVehicules > 0);
    graphe.push({
      '@type': 'OfferCatalog', '@id': `${urlLangue(BASE, '', langue)}#catalogue`, name: 'Location de véhicules en Guinée',
      itemListElement: cats.map((c) => ({ ...offreJour(c.prixDepuis, urlLangue(BASE, `vehicules.html?categorie=${c.id}`, langue), true, langue), itemOffered: { '@type': 'Service', name: `Location ${c.nom} en Guinée`, description: c.description } })),
    });
    html = remplirElement(html, 'categories', cats.map((c) => `
      <a class="carte-categorie" href="vehicules.html?categorie=${echapper(c.id)}">
        <div class="illus">${PHOTOS_CATEGORIES.includes(c.id) ? `<img src="/assets/accueil/${c.id}.webp" alt="" loading="lazy">` : ''}</div>
        <h3>${echapper(c.nom)}</h3><p>${echapper(c.description)}</p>
        <div class="depuis"><span>dès <b>${gnf(c.prixDepuis)}</b> / jour</span></div>
      </a>`).join(''));
    html = remplirElement(html, 'chiffre-vehicules', String(ref.categories.reduce((s, c) => s + c.nbVehicules, 0)));
    html = remplirElement(html, 'chiffre-agences', String(ref.agences.length));
    // Véhicule à la une (ou prix de départ des pick-up) déjà dans le HTML : rien ne bouge quand le script prend le relais
    const une = ref.une;
    const pick = ref.categories.find((c) => c.id === 'pick-up');
    if (une) {
      html = html.replace(/<a class="heros-lien" id="heros-lien" href="[^"]*">/, `<a class="heros-lien" id="heros-lien" href="vehicule.html?id=${une.id}" aria-label="${echapper(`${une.marque} ${une.modele}`)} : voir le véhicule">`);
      if (une.photo) html = html.replace(/<img id="heros-image"[^>]*>/, `<img id="heros-image" src="${echapper(une.photo)}" alt="${echapper(`${une.marque} ${une.modele}`)}" fetchpriority="high">`);
    }
    const prix = une ? une.prixJour : pick?.prixDepuis;
    if (prix) {
      html = html.replace('<div class="pastille-prix" id="pastille-prix" hidden>', '<div class="pastille-prix" id="pastille-prix">')
        .replace(/<span id="pastille-libelle">[^<]*<\/span><b><\/b>/, `<span id="pastille-libelle">${echapper(une ? `${une.marque} ${une.modele}` : 'Pick-up 4x4 dès')}</span><b>${gnf(prix)}</b>`);
    }
  }
  cachePage(res, ref ? 120 : 10);
  res.type('html').send(rendre(html, { titre, description, tete: blocTete({ base: BASE, titre, description, chemin: '', graphe, langue }), donnees: ref }));
});

/* ---------- Liste des véhicules (et pages par catégorie : /vehicules.html?categorie=4x4) ---------- */
routesPages.get('/vehicules.html', async (req, res) => {
  let html = GABARITS.liste;
  const langue = langueDe(res), en = langue === 'en';
  const gnf = (n) => gnfFr(n, langue);
  let ref = null, vehicules = [];
  try {
    ref = await lireReferentiel();
    ({ rows: vehicules } = await query(`${SELECT_VEHICULE} WHERE v.statut = 'disponible' ORDER BY v.vedette DESC, c.ordre, v.prix_jour, v.id`));
    vehicules = vehicules.map(vehiculePublic);
  } catch (e) { console.error('Liste : base indisponible', e.message); }
  const catParam = typeof req.query.categorie === 'string' ? req.query.categorie : '';
  const cat = ref?.categories.find((c) => c.id === catParam);
  const liste = cat ? vehicules.filter((v) => v.categorie.id === cat.id) : vehicules;
  const prixMin = liste.length ? Math.min(...liste.map((v) => v.prixJour)) : null;
  const nomCat = cat ? cat.nom.replace(/^./, (c) => c.toLowerCase()) : '';
  const catEn = cat ? (EN_CATEGORIES[cat.id] || cat.nom) : '';
  const titre = en
    ? (cat ? `${catEn} rental in Conakry and Guinea${prixMin ? ` — from ${gnf(prixMin)}/day` : ''} | allbusiness224`
      : `Car rental in Conakry: ${liste.length} vehicles${prixMin ? ` from ${gnf(prixMin)}/day` : ''} | allbusiness224`)
    : (cat ? `Location ${nomCat} à Conakry et en Guinée${prixMin ? ` — dès ${gnf(prixMin)}/jour` : ''} | allbusiness224`
      : `Location de voiture à Conakry : ${liste.length} véhicules${prixMin ? ` dès ${gnf(prixMin)}/jour` : ''} | allbusiness224`);
  const description = en
    ? (cat ? `${t(cat.description, langue)} ${catEn} rental in Guinea, with or without a driver${prixMin ? `, from ${gnf(prixMin)} per day` : ''}. Total price shown, online booking.`
      : 'Compare the vehicles for rent in Conakry and Guinea: city cars, sedans, SUVs, pick-ups, 4x4s, minibuses and prestige cars. Total price shown before you book, with or without a driver.')
    : (cat ? `${cat.description} Location ${nomCat} en Guinée, avec ou sans chauffeur${prixMin ? `, à partir de ${gnf(prixMin)} par jour` : ''}. Prix total affiché, réservation en ligne.`
      : 'Comparez les véhicules à louer à Conakry et en Guinée : citadines, berlines, SUV, pick-up, 4x4, minibus et prestige. Prix total affiché avant de réserver, avec ou sans chauffeur.');
  const chemin = cat ? `vehicules.html?categorie=${cat.id}` : 'vehicules.html';
  const graphe = [
    filAriane(BASE, [['Accueil', '/'], ['Véhicules', 'vehicules.html'], ...(cat ? [[cat.nom, chemin]] : [])], langue),
    { '@type': 'ItemList', name: en ? (cat ? `${catEn} rental` : 'Vehicles for rent') : (cat ? `Location ${nomCat}` : 'Véhicules à louer'), numberOfItems: liste.length,
      itemListElement: liste.map((v, i) => ({ '@type': 'ListItem', position: i + 1, url: urlLangue(BASE, `vehicule.html?id=${v.id}`, langue), name: `${v.marque} ${v.modele}` })) },
  ];
  if (cat) html = html.replace('<h1>Véhicules disponibles</h1>', `<h1>${en ? `${echapper(catEn)} rental in Guinea` : `Location ${echapper(nomCat)} en Guinée`}</h1>`)
    .replace('<div class="fil"><a href="index.html">Accueil</a> › Véhicules</div>', `<div class="fil"><a href="index.html">Accueil</a> › <a href="vehicules.html">Véhicules</a> › ${echapper(cat.nom)}</div>`);
  if (liste.length) {
    html = remplirElement(html, 'liste', liste.map((v) => carteServeur(v, langue)).join(''));
    html = remplirElement(html, 'nb-resultats', `${liste.length} véhicule${liste.length > 1 ? 's' : ''} à louer`);
  }
  cachePage(res, ref ? 120 : 10);
  res.type('html').send(rendre(html, { titre, description, tete: blocTete({ base: BASE, titre, description, chemin, graphe, langue }), donnees: ref }));
});

/* ---------- Fiche véhicule ---------- */
routesPages.get('/vehicule.html', async (req, res) => {
  let html = GABARITS.fiche;
  const langue = langueDe(res), en = langue === 'en';
  const gnf = (n) => gnfFr(n, langue);
  const id = Number(req.query.id);
  let v = null, ref = null;
  if (Number.isInteger(id) && id > 0) {
    try {
      const [{ rows: [l] }, r] = await Promise.all([query(`${SELECT_VEHICULE} WHERE v.id = $1 AND v.statut <> 'retire'`, [id]), lireReferentiel()]);
      ref = r;
      if (l) v = { ...vehiculePublic(l), enMaintenance: l.statut === 'maintenance' };
    } catch (e) { console.error('Fiche : base indisponible', e.message); cachePage(res, 10); return res.type('html').send(html); }
  }
  if (!v) {
    const titre = en ? 'Vehicle not found | allbusiness224' : 'Véhicule introuvable | allbusiness224';
    res.status(404);
    cachePage(res, 60);
    return res.type('html').send(rendre(html, { titre, description: en ? 'This vehicle is no longer available for rent.' : 'Ce véhicule n’est plus proposé à la location.', tete: blocTete({ indexer: false }), donnees: ref }));
  }
  const nom = `${v.marque} ${v.modele}`;
  const ville = v.agence.ville || 'Conakry';
  const titre = en ? `${nom} ${v.annee} rental in ${ville} — ${gnf(v.prixJour)}/day | allbusiness224`
    : `Location ${nom} ${v.annee} à ${ville} — ${gnf(v.prixJour)}/jour | allbusiness224`;
  const description = en
    ? `Rent the ${nom} (${(EN_CATEGORIES[v.categorie.id] || v.categorie.nom).toLowerCase()}) in ${ville}: ${v.places} seats, ${t(TRANSMISSION[v.transmission], langue).toLowerCase()} gearbox, ${t(CARBURANT[v.carburant] || '', langue).toLowerCase()}, ${t(kmLib(v), langue).toLowerCase()}. From ${gnf(v.prixJour)} per day, ${v.chauffeurObligatoire ? 'with a driver' : 'with or without a driver'}. Online booking.`
    : `Louez le ${nom} (${v.categorie.nom.toLowerCase()}) à ${ville} : ${v.places} places, boîte ${TRANSMISSION[v.transmission].toLowerCase()}, ${(CARBURANT[v.carburant] || '').toLowerCase()}, ${kmLib(v).toLowerCase()}. À partir de ${gnf(v.prixJour)} par jour, ${v.chauffeurObligatoire ? 'avec chauffeur' : 'avec ou sans chauffeur'}. Réservation en ligne.`;
  const chemin = `vehicule.html?id=${v.id}`;
  const graphe = [
    filAriane(BASE, [['Accueil', '/'], ['Véhicules', 'vehicules.html'], [v.categorie.nom, `vehicules.html?categorie=${v.categorie.id}`], [nom, chemin]], langue),
    vehiculeLd(v, langue),
  ];
  html = remplirElement(html, 'fil-nom', echapper(nom));
  html = remplirElement(html, 'fiche', `<div class="fiche"><div>
      <div class="fiche-visuel">${imageVehicule(v, 'fetchpriority="high"')}</div>
      <h1 class="fiche-titre">${echapper(nom)}</h1>
      <p class="texte-gris">${echapper(v.categorie.nom)} · ${v.annee} · ${echapper(v.agence.nom)}</p>
      ${v.description ? `<p>${echapper(v.description)}</p>` : ''}
      <ul class="caracteristiques"><li>${v.places} places</li><li>${v.portes} portes</li><li>${TRANSMISSION[v.transmission]}</li><li>${CARBURANT[v.carburant] || ''}</li><li>${v.bagages} bagages</li>${v.climatisation ? '<li>Climatisée</li>' : ''}${v.quatreRoues ? '<li>4 roues motrices</li>' : ''}<li>${kmLib(v)}</li></ul>
    </div><aside class="panneau"><div class="prix"><div class="montant">${gnf(v.prixJour)} <small>/ jour</small></div>
      <p class="petit texte-gris">Caution ${gnf(v.caution)} · ${v.chauffeurObligatoire ? 'avec chauffeur' : 'avec ou sans chauffeur'}</p></div></aside></div>`);
  cachePage(res);
  res.type('html').send(rendre(html, {
    titre, description,
    tete: blocTete({ base: BASE, titre, description, chemin, image: v.photo || 'assets/og.jpg', imageAlt: nom, type: 'product', graphe, langue }),
    donnees: ref,
  }));
});

/* ---------- Plan du site ---------- */
const PAGES_STATIQUES = ['agences.html', 'entreprises.html', 'contact.html', 'suivi.html', 'conditions.html', 'confidentialite.html'];
routesPages.get('/sitemap.xml', async (_req, res) => {
  const [{ rows: vs }, ref] = await Promise.all([
    query(`SELECT id FROM vehicules WHERE statut <> 'retire' ORDER BY id`), lireReferentiel()]);
  // Chaque page existe en français et en anglais : deux entrées, reliées par leurs versions alternatives
  const alternatives = (chemin) => ['fr', 'en', 'x-default'].map((l) =>
    `<xhtml:link rel="alternate" hreflang="${l}" href="${echapper(urlLangue(BASE, chemin, l === 'x-default' ? 'fr' : l))}"/>`).join('');
  const url = (chemin, _lastmod, priorite) => ['fr', 'en'].map((l) =>
    `  <url><loc>${echapper(urlLangue(BASE, chemin, l))}</loc>${alternatives(chemin)}<priority>${l === 'fr' ? priorite : (Number(priorite) * 0.9).toFixed(1)}</priority></url>`).join('\n');
  const lignes = [
    url('', null, '1.0'), url('vehicules.html', null, '0.9'),
    ...ref.categories.filter((c) => c.nbVehicules > 0).map((c) => url(`vehicules.html?categorie=${c.id}`, null, '0.8')),
    ...vs.map((v) => url(`vehicule.html?id=${v.id}`, null, '0.7')),
    ...PAGES_STATIQUES.map((p) => url(p, null, p === 'entreprises.html' || p === 'agences.html' ? '0.7' : '0.4')),
  ];
  cachePage(res, 3600);
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${lignes.join('\n')}\n</urlset>\n`);
});

/* ---------- llms.txt : résumé du site pour les assistants IA (https://llmstxt.org) ---------- */
routesPages.get('/llms.txt', async (_req, res) => {
  const [ref, c, { rows }] = await Promise.all([lireReferentiel(), contact(),
    query(`${SELECT_VEHICULE} WHERE v.statut = 'disponible' ORDER BY c.ordre, v.prix_jour, v.id`)]);
  const t = ref.tarifs;
  const vs = rows.map(vehiculePublic);
  const texte = `# ${NOM}

> ${NOM} est une agence de location de véhicules en Guinée, basée à Lambanyi (Conakry). Elle loue des citadines, berlines, SUV, pick-up, 4x4 et minibus, avec ou sans chauffeur, à Conakry et dans tout le pays (${VILLES.filter((v) => v !== 'Conakry').join(', ')}). Les prix sont en francs guinéens (GNF), toutes taxes comprises, et la réservation se fait en ligne.

## Contact
- Adresse : ${c.adresse}
- Téléphone et WhatsApp : ${c.telephone}
- E-mail : ${c.email}
- Horaires : ${c.horaires}
- Site : ${BASE}/

## Catégories et prix de départ (par jour)
${ref.categories.filter((x) => x.nbVehicules > 0).map((x) => `- [${x.nom}](${BASE}/vehicules.html?categorie=${x.id}) : dès ${gnf(x.prixDepuis)} — ${x.description} Âge minimum ${x.ageMinimum} ans, ${x.permisAnnees} ans de permis.`).join('\n')}

## Véhicules disponibles
${vs.map((v) => `- [${v.marque} ${v.modele} (${v.annee})](${BASE}/vehicule.html?id=${v.id}) : ${v.categorie.nom}, ${v.places} places, ${TRANSMISSION[v.transmission].toLowerCase()}, ${gnf(v.prixJour)} par jour, caution ${gnf(v.caution)}, ${kmLib(v).toLowerCase()}${v.chauffeurObligatoire ? ', avec chauffeur uniquement' : ''}.`).join('\n')}

## Services et options
- Chauffeur : ${gnf(t.chauffeurJour)} par jour. Sans permis ni caution à fournir.
- Voyage à l'intérieur du pays : supplément de ${t.interieurPct} %${t.interieurChauffeur ? ', avec chauffeur' : ''}.
- Protection totale (rachat de franchise) : ${gnf(t.protectionJour)} par jour.
- GPS : ${gnf(t.gpsJour)} par jour. Siège enfant : ${gnf(t.siegeEnfantJour)} par jour. Conducteur additionnel : ${gnf(t.conducteurAdditionnelJour)} par jour.
- Livraison et reprise à l'adresse du client à Conakry : ${gnf(t.livraison)}.
- Remises longue durée : ${ref.degressif.map((d) => `−${d.pct} % dès ${d.min} jours`).join(', ')}.

## Conditions essentielles
- Documents : pièce d'identité et, pour conduire, permis de conduire (âge et ancienneté du permis selon la catégorie).
- Paiement : au comptoir (espèces ou carte), Orange Money, MTN Mobile Money ou virement.
- Annulation gratuite jusqu'à ${t.annulationHeures} heures avant le départ.
- Carburant non compris : le véhicule est rendu au même niveau qu'au départ.
- Entreprises, ONG et sociétés minières : location longue durée sur devis (${BASE}/entreprises.html).

## Pages utiles
- [Réserver un véhicule](${BASE}/vehicules.html)
- [Location longue durée pour entreprises et mines](${BASE}/entreprises.html)
- [Agences](${BASE}/agences.html)
- [Contact](${BASE}/contact.html)
- [Conditions générales de location](${BASE}/conditions.html)

## In English
${NOM} is a vehicle rental company in Guinea, based in Lambanyi (Conakry). It rents city cars, sedans, SUVs, pick-ups, 4x4s and minibuses, with or without a driver, in Conakry and across the country. Prices are in Guinean francs (GNF), all taxes included; payment at the counter, by Orange Money, MTN Mobile Money or bank transfer. Free cancellation up to ${t.annulationHeures} hours before pick-up. The whole site is available in English: ${BASE}/en/ (vehicles: ${BASE}/en/vehicules.html, business and long-term rental: ${BASE}/en/entreprises.html, contact: ${BASE}/en/contact.html).
`;
  cachePage(res, 3600);
  res.type('text/plain; charset=utf-8').send(texte);
});
