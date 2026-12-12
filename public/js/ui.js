/* Composants d'interface partagés par toutes les pages. */
(function () {
  const P = {
    voiture: '<path d="M5 17h14M3 13.5 5 8a2 2 0 0 1 1.9-1.4h10.2A2 2 0 0 1 19 8l2 5.5V17a1 1 0 0 1-1 1h-1.5M3 13.5V17a1 1 0 0 0 1 1h1.5M3 13.5h18"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
    lieu: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    calendrier: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    bouclier: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    telephone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/>',
    whatsapp: '<path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.4-4.2A8.5 8.5 0 1 1 20.5 11.7z"/><path d="M9 8.5c0 3.5 2.8 6.5 6.5 6.5l1-1.5-2-1-1 1c-1.2-.5-2.3-1.6-2.8-2.8l1-1-1-2z" fill="currentColor" stroke="none"/>',
    utilisateur: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    groupe: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 4.5 5"/>',
    places: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    valise: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M4 12h16"/>',
    boite: '<circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><path d="M6 8v8M12 8v8M18 8v4H6"/>',
    carburant: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
    flocon: '<path d="M12 2v20M4.9 6l14.2 12M4.9 18 19.1 6"/>',
    porte: '<path d="M5 21V8l6-5h8v18z"/><path d="M14 13h2"/>',
    route: '<path d="M4 21 9 3M20 21 15 3M12 6v2M12 11v2M12 16v2"/>',
    chauffeur: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5 9.6 11M14.4 11l6.1-.5M12 14.5V21"/>',
    quatre: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 15V9l-2 3h4M15 9v6M13 9h4"/>',
    argent: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
    mobile: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    etoile: '<path d="M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.36l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93z"/>',
    entreprise: '<path d="M3 21h18M5 21V5l7-2v18M19 21V9l-7-2"/><path d="M8 8v.01M8 12v.01M8 16v.01M15 12v.01M15 16v.01"/>',
    avion: '<path d="M10.5 13.5 3 11l1.5-1.5 8 1L17 6a2 2 0 0 1 3 3l-4.5 4.5 1 8L15 23l-2.5-7.5-3 3V21L8 22l-1-3-3-1 1.5-1.5H7z"/>',
    assistance: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4" height="6" rx="1.5"/><rect x="17.5" y="13" width="4" height="6" rx="1.5"/><path d="M19.5 19a3 3 0 0 1-3 3H13"/>',
    cle: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14.5 8.5l2 2"/>',
    fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    flecheG: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
    filtre: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    attention: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
    crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    tableau: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    liste: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    reglages: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    message: '<path d="M4 5h16v11H9l-5 4z"/>',
    deconnexion: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    imprimer: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>',
    recherche: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    maison: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
    telecharger: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
    cloche: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    partager: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/>',
    graphique: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    outil: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    sms: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
  };
  const icone = (nom, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nom] || ''}</svg>`;

  const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Langue de la page (fr à la racine, en sous /en/) et devise d'affichage choisie par le visiteur
  const LANGUE = document.documentElement.lang === 'en' ? 'en' : 'fr';
  const LOC = LANGUE === 'en' ? 'en-GB' : 'fr-FR';
  const t = (texte) => (window.AB_I18N ? window.AB_I18N.t(texte) : texte);
  const lireStockage = (cle) => { try { return localStorage.getItem(cle); } catch (e) { return null; } };
  const ecrireStockage = (cle, v) => { try { localStorage.setItem(cle, v); } catch (e) { /* navigation privée */ } };
  const lireStockageSession = (cle) => { try { return sessionStorage.getItem(cle); } catch (e) { return null; } };
  const ecrireStockageSession = (cle, v) => { try { sessionStorage.setItem(cle, v); } catch (e) { /* navigation privée */ } };
  const DEVISES = { GNF: 'GNF', EUR: 'EUR €', USD: 'USD $', XOF: 'XOF (FCFA)' };
  const ADMIN = /admin\.html$/.test(location.pathname);
  const devise = ADMIN ? 'GNF' : (DEVISES[lireStockage('ab224-devise')] ? lireStockage('ab224-devise') : 'GNF');
  let taux = null;
  try { taux = JSON.parse(lireStockage('ab224-taux') || 'null'); } catch (e) { taux = null; }
  const nombre = (n) => new Intl.NumberFormat(LOC).format(n).replace(/[\u202f\u00a0]/g, ' ');
  /** Montant en GNF, suivi de son équivalent dans la devise choisie (indicatif : la location se paie en GNF). */
  const gnf = (n) => {
    const base = nombre(n) + ' GNF';
    if (devise === 'GNF' || !taux || !taux[devise] || !Number.isFinite(Number(n))) return base;
    const conv = new Intl.NumberFormat(LOC, { style: 'currency', currency: devise, maximumFractionDigits: 0 }).format(Number(n) / taux[devise]);
    return `${base} (≈ ${conv.replace(/[\u202f\u00a0]/g, ' ')})`;
  };
  const TZ = 'Africa/Conakry';
  const dateCourte = (d) => new Date(d).toLocaleDateString(LOC, { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
  const dateLongue = (d) => new Date(d).toLocaleDateString(LOC, { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const heure = (d) => new Date(d).toLocaleTimeString(LOC, { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).replace(':', LANGUE === 'en' ? ':' : ' h ');
  const dateHeure = (d) => `${dateCourte(d)} · ${heure(d)}`;
  const dateSimple = (iso) => iso ? new Date(String(iso).slice(0, 10) + 'T12:00:00Z').toLocaleDateString(LOC, { timeZone: 'UTC' }) : '—';
  const param = (nom) => new URLSearchParams(location.search).get(nom);
  const telLien = (t) => 'tel:' + String(t || '').replace(/[^\d+]/g, '');
  const waLien = (t, texte) => 'https://wa.me/' + String(t || '').replace(/\D/g, '') + (texte ? '?text=' + encodeURIComponent(texte) : '');

  /* ---------- Illustrations des véhicules (quand la photo manque) ---------- */
  const COULEURS = { blanc: '#eef1f4', 'blanc nacré': '#f4f1ea', noir: '#25292f', gris: '#8f989f', rouge: '#c63a3f', bleu: '#1e5f99', beige: '#cbb894', vert: '#3d6b4f', argent: '#c4cad0', marron: '#6d4c35' };
  const FORMES = {
    economique: { c: 'M30 98V82q0-10 14-12l48-6 26-22q5-4 13-4h65q10 0 16 8l20 20q30 4 44 10 8 4 8 14v8z', v: 'M124 46q3-3 8-3h34v21h-66zM172 43h22q6 0 11 7l13 14h-46z', r: [82, 236], rr: 16 },
    berline: { c: 'M20 96V82q0-8 14-10l54-6 32-22q6-4 14-4h66q10 0 18 8l22 18 46 4q12 2 12 14v12z', v: 'M126 48q4-3 10-3h34v19h-68zM176 45h22q8 0 14 7l12 12h-48z', r: [76, 250], rr: 16 },
    suv: { c: 'M22 98V74q0-10 14-12l44-4 24-28q4-4 12-4h108q10 0 16 8l22 24q28 4 34 12 4 6 4 16v12z', v: 'M110 34q3-3 8-3h40v25H90zM164 31h40v25h-40zM210 31h12q7 0 12 7l12 18h-36z', r: [78, 252], rr: 19 },
    'pick-up': { c: 'M14 98V64h114V34q0-8 8-8h84q10 0 16 8l22 26q32 4 40 12 4 6 4 16v10z', v: 'M136 32h40v24h-40zM182 32h36q8 0 13 8l12 16h-61z', r: [70, 250], rr: 19, ligne: 'M14 64h114' },
    '4x4': { c: 'M18 98V70q0-10 12-12l34-2 18-30q3-4 10-4h138q10 0 15 8l17 26q30 4 36 12 4 6 4 18v12z', v: 'M90 28h50v24H74zM146 28h50v24h-50zM202 28h28q6 0 10 6l11 18h-49z', r: [74, 250], rr: 19, ligne: 'M96 17h128' },
    minibus: { c: 'M14 98V30q0-12 14-12h218q12 0 20 12l24 32q12 4 12 18v18z', v: 'M24 26h44v28H24zM74 26h44v28H74zM124 26h44v28h-44zM174 26h44v28h-44zM224 26h22q6 0 10 6l16 22h-48z', r: [64, 252], rr: 17 },
    prestige: { c: 'M16 96V84q0-8 14-10l60-8 36-22q7-4 16-4h56q12 0 22 8l26 18 44 4q12 2 12 14v12z', v: 'M128 47q5-3 12-3h32v20h-68zM178 44h20q10 0 18 6l14 14h-52z', r: [76, 256], rr: 16 },
  };
  function illustration(categorie, couleur = 'blanc') {
    const f = FORMES[categorie] || FORMES.berline;
    const fond = COULEURS[String(couleur).toLowerCase()] || COULEURS.blanc;
    const clair = ['blanc', 'blanc nacré', 'argent', 'beige'].includes(String(couleur).toLowerCase()) || !COULEURS[String(couleur).toLowerCase()];
    const contour = clair ? '#9aa5b0' : 'rgba(0,0,0,.35)';
    const roues = f.r.map((x) => `<circle cx="${x}" cy="102" r="${f.rr}" fill="#1b1e22"/><circle cx="${x}" cy="102" r="${f.rr * .5}" fill="#c3cad1"/><circle cx="${x}" cy="102" r="${f.rr * .18}" fill="#6b7580"/>`).join('');
    return `<svg viewBox="0 0 320 130" role="img" aria-label="Illustration du véhicule"><ellipse cx="160" cy="120" rx="150" ry="7" fill="rgba(10,42,68,.12)"/>
      <path d="${f.c}" fill="${fond}" stroke="${contour}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="${f.v}" fill="#24384b" opacity=".88"/>${f.ligne ? `<path d="${f.ligne}" stroke="${contour}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : ''}
      <path d="M${f.c.match(/^M(\d+)/)[1]} 90h14" stroke="#de2d37" stroke-width="4" stroke-linecap="round"/>
      ${roues}</svg>`;
  }
  const visuelVehicule = (v, alt) => v.photo
    ? `<img src="${echapper(v.photo)}" alt="${echapper(alt || `${v.marque} ${v.modele}`)}" loading="lazy">`
    : illustration(v.categorie?.id || v.categorieId, v.couleur);

  /* ---------- Libellés ---------- */
  const STATUTS = {
    en_attente: ['En attente de confirmation', 'orange'], confirmee: ['Confirmée', 'bleu'], en_cours: ['En cours', 'vert'],
    terminee: ['Terminée', 'gris'], annulee: ['Annulée', 'rouge'],
  };
  const PAIEMENTS = { non_paye: ['Non payée', 'orange'], a_verifier: ['Paiement en vérification', 'or'], paye: ['Payée', 'vert'], rembourse: ['Remboursée', 'gris'] };
  const MODES = { agence: 'Au comptoir (espèces ou carte)', orange_money: 'Orange Money', mtn_momo: 'MTN Mobile Money', virement: 'Virement bancaire' };
  const badgeStatut = (s) => `<span class="badge ${STATUTS[s]?.[1] || ''}">${STATUTS[s]?.[0] || s}</span>`;
  const badgePaiement = (s) => `<span class="badge ${PAIEMENTS[s]?.[1] || ''}">${PAIEMENTS[s]?.[0] || s}</span>`;
  const transmission = (t) => (t === 'automatique' ? 'Automatique' : 'Manuelle');
  const carburantLib = (c) => ({ essence: 'Essence', diesel: 'Diesel', hybride: 'Hybride', electrique: 'Électrique' }[c] || c);

  function caracteristiques(v) {
    return `<ul class="caracteristiques">
      <li>${icone('places')} ${v.places} places</li>
      <li>${icone('boite')} ${transmission(v.transmission)}</li>
      <li>${icone('valise')} ${v.bagages} bagage${v.bagages > 1 ? 's' : ''}</li>
      <li>${icone('carburant')} ${carburantLib(v.carburant)}</li>
      ${v.climatisation ? `<li>${icone('flocon')} Climatisée</li>` : ''}
      ${v.quatreRoues ? `<li>${icone('quatre')} 4 roues motrices</li>` : ''}
    </ul>`;
  }
  const kmLib = (v) => (v.kmInclusJour ? `${nombre(v.kmInclusJour)} km/jour inclus` : 'Kilométrage illimité');

  /* ---------- Recherche : dates et paramètres partagés entre les pages ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const localIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;   // Conakry = GMT
  const HEURES = []; for (let h = 7; h <= 20; h++) { HEURES.push(`${pad(h)}:00`); if (h < 20) HEURES.push(`${pad(h)}:30`); }
  function rechercheParDefaut() {
    const demain = new Date(Date.now() + 86400_000);
    return { agence: 'lambanyi', retour: '', debut: `${localIso(demain)}T09:00`, fin: `${localIso(new Date(demain.getTime() + 3 * 86400_000))}T09:00`, chauffeur: false, zone: 'conakry' };
  }
  function lireRecherche() {
    const d = rechercheParDefaut();
    const ok = (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s || '');
    const r = {
      agence: param('agence') || d.agence, retour: param('retour') || '',
      debut: ok(param('debut')) ? param('debut') : d.debut, fin: ok(param('fin')) ? param('fin') : d.fin,
      chauffeur: param('chauffeur') === '1', zone: param('zone') === 'interieur' ? 'interieur' : 'conakry',
    };
    if (new Date(r.debut + ':00Z') < new Date()) { r.debut = d.debut; if (new Date(r.fin + ':00Z') <= new Date(r.debut + ':00Z')) r.fin = d.fin; }
    return r;
  }
  function urlRecherche(page, r, extra = {}) {
    const p = new URLSearchParams();
    p.set('agence', r.agence); if (r.retour && r.retour !== r.agence) p.set('retour', r.retour);
    p.set('debut', r.debut); p.set('fin', r.fin);
    if (r.chauffeur) p.set('chauffeur', '1'); if (r.zone === 'interieur') p.set('zone', 'interieur');
    Object.entries(extra).forEach(([k, v]) => v !== undefined && v !== null && v !== '' && p.set(k, v));
    return `${page}?${p}`;
  }
  const optionsAgences = (agences, choisie) => {
    const villes = [...new Set(agences.map((a) => a.ville))];
    return villes.map((v) => `<optgroup label="${echapper(v)}">${agences.filter((a) => a.ville === v).map((a) =>
      `<option value="${echapper(a.id)}" ${a.id === choisie ? 'selected' : ''}>${echapper(a.nom)}${a.aeroport ? ' ✈' : ''}</option>`).join('')}</optgroup>`).join('');
  };
  const optionsHeures = (choisie) => HEURES.map((h) => `<option ${h === choisie ? 'selected' : ''}>${h}</option>`).join('');

  /** Formulaire de recherche (accueil, résultats). onRecherche(r) reçoit la recherche validée. */
  async function formulaireRecherche(conteneur, r, onRecherche) {
    const { agences } = await Store.referentiel();
    const [dj, dh] = r.debut.split('T'), [fj, fh] = r.fin.split('T');
    const aujourdhui = localIso(new Date());
    conteneur.innerHTML = `
      <div class="onglets-recherche" role="group" aria-label="Type de location">
        <button type="button" data-chauffeur="0" aria-pressed="${!r.chauffeur}">${icone('cle')} Je conduis</button>
        <button type="button" data-chauffeur="1" aria-pressed="${r.chauffeur}">${icone('chauffeur')} Avec chauffeur</button>
        <button type="button" data-zone aria-pressed="${r.zone === 'interieur'}">${icone('route')} Voyage à l'intérieur du pays</button>
      </div>
      <form class="grille-recherche" novalidate>
        <div class="champ"><label for="r-agence">Agence de départ</label><select id="r-agence" class="saisie" name="agence">${optionsAgences(agences, r.agence)}</select></div>
        <div class="champ ${r.retour && r.retour !== r.agence ? '' : 'cache'}" id="bloc-retour"><label for="r-retour">Agence de retour</label><select id="r-retour" class="saisie" name="retour">${optionsAgences(agences, r.retour || r.agence)}</select></div>
        <div class="champ"><label for="r-dj">Départ</label><div class="date-heure"><input id="r-dj" type="date" class="saisie" name="dj" value="${dj}" min="${aujourdhui}" required><select class="saisie" name="dh" aria-label="Heure de départ">${optionsHeures(dh)}</select></div></div>
        <div class="champ"><label for="r-fj">Retour</label><div class="date-heure"><input id="r-fj" type="date" class="saisie" name="fj" value="${fj}" min="${aujourdhui}" required><select class="saisie" name="fh" aria-label="Heure de retour">${optionsHeures(fh)}</select></div></div>
        <button class="btn btn-principal btn-large" type="submit">${icone('recherche')} Voir les véhicules</button>
      </form>
      <div class="retour-different"><label class="case"><input type="checkbox" id="r-autre" ${r.retour && r.retour !== r.agence ? 'checked' : ''}> Restituer dans une autre agence</label></div>`;
    const form = conteneur.querySelector('form');
    const grille = form;
    const majGrille = () => { grille.style.gridTemplateColumns = conteneur.querySelector('#bloc-retour').classList.contains('cache') ? '' : '1.1fr 1.1fr 1.2fr 1.2fr auto'; };
    conteneur.querySelectorAll('[data-chauffeur]').forEach((b) => b.addEventListener('click', () => {
      r.chauffeur = b.dataset.chauffeur === '1';
      conteneur.querySelectorAll('[data-chauffeur]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    conteneur.querySelector('[data-zone]').addEventListener('click', (e) => {
      r.zone = r.zone === 'interieur' ? 'conakry' : 'interieur';
      e.currentTarget.setAttribute('aria-pressed', String(r.zone === 'interieur'));
    });
    conteneur.querySelector('#r-autre').addEventListener('change', (e) => { conteneur.querySelector('#bloc-retour').classList.toggle('cache', !e.target.checked); if (window.innerWidth > 980) majGrille(); });
    if (window.innerWidth > 980) majGrille();
    form.dj.addEventListener('change', () => {
      if (form.fj.value <= form.dj.value) { const d = new Date(form.dj.value + 'T00:00:00Z'); form.fj.value = localIso(new Date(d.getTime() + 3 * 86400_000)); }
      form.fj.min = form.dj.value;
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = { ...r, agence: form.agence.value, retour: conteneur.querySelector('#r-autre').checked ? form.retour.value : '', debut: `${form.dj.value}T${form.dh.value}`, fin: `${form.fj.value}T${form.fh.value}` };
      if (!form.dj.value || !form.fj.value) return notifier('Choisissez vos dates de départ et de retour.', 'erreur');
      if (new Date(n.fin + ':00Z') <= new Date(n.debut + ':00Z')) return notifier('La date de retour doit suivre la date de départ.', 'erreur');
      if (new Date(n.debut + ':00Z') < new Date(Date.now() + 2 * 3600_000)) return notifier('Le départ doit être prévu au moins 2 heures à l’avance.', 'erreur');
      onRecherche(n);
    });
  }
  const nbJours = (r) => Math.max(1, Math.ceil(((new Date(r.fin + ':00Z') - new Date(r.debut + ':00Z')) / 60000 - 59) / 1440));

  /* ---------- Notifications, formulaires ---------- */
  let minuteur;
  function notifier(message, type = '') {
    let n = document.querySelector('.notification');
    if (!n) { n = document.createElement('div'); n.className = 'notification'; n.setAttribute('role', 'status'); document.body.append(n); }
    n.textContent = message; n.className = `notification ${type}`;
    requestAnimationFrame(() => n.classList.add('visible'));
    clearTimeout(minuteur); minuteur = setTimeout(() => n.classList.remove('visible'), 4200);
  }
  function effacerErreurs(form) {
    form.querySelectorAll('.erreur-champ').forEach((e) => e.remove());
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  }
  /** Affiche les erreurs du serveur sous les champs (attribut data-champ ou name). */
  function afficherErreurs(form, err) {
    effacerErreurs(form);
    let premier = null;
    Object.entries(err.champs || {}).forEach(([champ, message]) => {
      const el = form.querySelector(`[data-champ="${champ}"]`) || form.querySelector(`[name="${champ.split('.').pop()}"]`);
      if (!el) return;
      el.setAttribute('aria-invalid', 'true');
      const m = document.createElement('div'); m.className = 'erreur-champ'; m.textContent = message;
      (el.closest('.champ') || el.parentElement).append(m);
      premier ??= el;
    });
    notifier(err.message, 'erreur');
    premier?.focus();
  }
  async function occupe(bouton, fn) {
    const texte = bouton.innerHTML; bouton.disabled = true; bouton.innerHTML = 'Patientez…';
    try { return await fn(); } finally { bouton.disabled = false; bouton.innerHTML = texte; }
  }
  function modale(html) {
    const d = document.createElement('dialog'); d.className = 'modale';
    d.innerHTML = `<div class="contenu-modale">${html}</div>`;
    document.body.append(d); d.addEventListener('close', () => d.remove());
    d.querySelectorAll('[data-fermer]').forEach((b) => b.addEventListener('click', () => d.close()));
    d.showModal();
    return d;
  }

  /* ---------- En-tête et pied de page ---------- */
  let contactCache = null;
  /* ---------- Langue et devise ---------- */
  /** Même page dans l'autre langue : /en/… ⇄ /… */
  function urlAutreLangue() {
    const chemin = LANGUE === 'en' ? (location.pathname.replace(/^\/en(?=\/|$)/, '') || '/') : '/en' + location.pathname;
    return chemin + location.search + location.hash;
  }
  function outilsInternationaux() {
    if (ADMIN) return '';
    const lien = LANGUE === 'en'
      ? `<a class="bascule-langue" href="${echapper(urlAutreLangue())}" hreflang="fr" lang="fr" title="Version française">FR</a>`
      : `<a class="bascule-langue" href="${echapper(urlAutreLangue())}" hreflang="en" lang="en" title="English version">EN</a>`;
    return `${lien}<select class="choix-devise" id="choix-devise" aria-label="Devise d'affichage">${Object.entries(DEVISES).map(([k, l]) => `<option value="${k}" ${k === devise ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  }
  function brancherOutilsInternationaux() {
    const lien = document.querySelector('.entete-actions .bascule-langue');
    if (lien) lien.addEventListener('click', () => ecrireStockage('ab224-langue', LANGUE === 'en' ? 'fr' : 'en'));
    const choix = document.getElementById('choix-devise');
    if (choix) choix.addEventListener('change', async () => {
      ecrireStockage('ab224-devise', choix.value);
      if (choix.value !== 'GNF') {
        try { const r = await Store.referentiel(); if (r.devises) ecrireStockage('ab224-taux', JSON.stringify(r.devises)); } catch (e) { /* taux précédents conservés */ }
      }
      location.reload();
    });
    // Taux rafraîchis à chaque visite quand une devise étrangère est choisie
    if (devise !== 'GNF') Store.referentiel().then((r) => { if (r.devises) ecrireStockage('ab224-taux', JSON.stringify(r.devises)); }).catch(() => {});
    // Visiteur dont le navigateur n'est pas en français : proposer la version anglaise une fois
    const pref = lireStockage('ab224-langue');
    if (LANGUE === 'fr' && !pref && !ADMIN && !/^fr\b/i.test(navigator.language || 'fr')) {
      const b = document.createElement('div');
      b.className = 'bandeau-langue';
      b.lang = 'en';
      b.innerHTML = `<div class="conteneur"><span>This website is also available in English.</span><a class="btn btn-principal btn-petit" href="${echapper(urlAutreLangue())}">English version</a><button type="button" class="btn btn-contour btn-petit">Rester en français</button></div>`;
      b.querySelector('a').addEventListener('click', () => ecrireStockage('ab224-langue', 'en'));
      b.querySelector('button').addEventListener('click', () => { ecrireStockage('ab224-langue', 'fr'); b.remove(); });
      document.body.prepend(b);
    }
  }

  async function habiller(pageActive) {
    const s = await Store.chargerSession();
    try { contactCache = await Store.contact(); } catch (e) { contactCache = {}; }
    const c = contactCache;
    const liens = [['vehicules.html', 'Nos véhicules'], ['agences.html', 'Agences'], ['entreprises.html', 'Entreprises & longue durée'], ['suivi.html', 'Gérer ma réservation'], ['contact.html', 'Contact']];
    const entete = document.getElementById('entete');
    if (entete) {
      entete.outerHTML = `<a class="lien-evitement" href="#contenu">Aller au contenu</a>
      <div class="bandeau-haut"><div class="conteneur">
        <span>${icone('lieu')} ${echapper(c.adresse || 'Conakry, Guinée')}</span>
        <span>${c.telephone ? `${icone('telephone')} <a href="${telLien(c.telephone)}">${echapper(c.telephone)}</a>` : ''} ${c.horaires ? `&nbsp;·&nbsp; ${echapper(c.horaires)}` : ''}</span>
      </div></div>
      <header class="entete"><div class="conteneur">
        <a class="logo" href="index.html" aria-label="allbusiness224, accueil"><img src="/assets/logo-symbole.webp" alt="" width="46" height="43"><span>ALLBUSINESS<b>224</b></span></a>
        <nav class="nav" id="nav" aria-label="Navigation principale">${liens.map(([h, t]) => `<a href="${h}" ${pageActive === h ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
        <div class="entete-actions">
          ${outilsInternationaux()}
          ${s ? `<a class="btn btn-contour btn-petit" href="${s.role === 'client' ? 'compte.html' : 'admin.html'}">${icone('utilisateur')} <span class="btn-texte">${echapper(s.prenom)}</span></a>`
            : `<a class="btn btn-contour btn-petit" href="connexion.html?retour=${encodeURIComponent(location.pathname.split('/').pop() + location.search)}">${icone('utilisateur')} <span class="btn-texte">Se connecter</span></a>`}
          <button class="bouton-menu" aria-label="Menu" aria-expanded="false" aria-controls="nav">${icone('menu')}</button>
        </div>
      </div></header>`;
      brancherOutilsInternationaux();
      const bouton = document.querySelector('.bouton-menu'), nav = document.getElementById('nav');
      bouton.addEventListener('click', () => { const o = nav.classList.toggle('ouvert'); bouton.setAttribute('aria-expanded', String(o)); bouton.innerHTML = icone(o ? 'fermer' : 'menu'); });
    }
    const pied = document.getElementById('pied');
    if (pied) {
      pied.outerHTML = `<footer class="pied"><div class="conteneur">
        <div class="pied-grille">
          <div>
            <a class="logo" href="index.html"><img src="/assets/logo-symbole.webp" alt="" width="40" height="38"><span>ALLBUSINESS<b>224</b></span></a>
            <p class="petit">Location de véhicules en Guinée : citadines, berlines, SUV, pick-up, 4x4 et minibus, avec ou sans chauffeur, à Conakry et dans tout le pays.</p>
            <div class="moyens-paiement" aria-label="Moyens de paiement acceptés"><span class="moyen om">Orange Money</span><span class="moyen mtn">MTN MoMo</span><span class="moyen">Espèces</span><span class="moyen">Virement</span></div>
          </div>
          <div><h4>Louer</h4><ul>
            <li><a href="vehicules.html">Toute la flotte</a></li><li><a href="vehicules.html?categorie=pick-up,4x4">Pick-up et 4x4</a></li>
            <li><a href="vehicules.html?chauffeur=1">Location avec chauffeur</a></li><li><a href="vehicules.html?categorie=minibus">Minibus et groupes</a></li>
            <li><a href="vehicules.html?categorie=prestige">Mariages et cérémonies</a></li></ul></div>
          <div><h4>allbusiness224</h4><ul>
            <li><a href="entreprises.html">Entreprises et mines</a></li><li><a href="agences.html">Nos agences</a></li>
            <li><a href="suivi.html">Gérer ma réservation</a></li><li><a href="conditions.html">Conditions de location</a></li>
            <li><a href="confidentialite.html">Confidentialité</a></li></ul></div>
          <div><h4>Nous joindre</h4><ul>
            ${c.telephone ? `<li class="contact-ligne">${icone('telephone')}<a href="${telLien(c.telephone)}">${echapper(c.telephone)}</a></li>` : ''}
            ${c.whatsapp ? `<li class="contact-ligne">${icone('whatsapp')}<a href="${waLien(c.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a></li>` : ''}
            ${c.email ? `<li class="contact-ligne">${icone('mail')}<a href="mailto:${echapper(c.email)}">${echapper(c.email)}</a></li>` : ''}
            <li class="contact-ligne">${icone('lieu')}<span>${echapper(c.adresse || '')}</span></li>
            ${c.horaires ? `<li class="contact-ligne">${icone('horloge')}<span>${echapper(c.horaires)}</span></li>` : ''}</ul></div>
        </div>
        <div class="pied-bas"><span>© ${new Date().getFullYear()} allbusiness224 — Tous droits réservés. <button type="button" class="btn-lien installer-app cache" data-installer>${icone('telecharger')} Installer l'application</button></span><span>Prix en francs guinéens (GNF), toutes taxes comprises.</span></div>
      </div></footer>
      ${c.whatsapp ? `<a class="whatsapp-flottant" href="${waLien(c.whatsapp, LANGUE === 'en' ? 'Hello allbusiness224, I would like to rent a vehicle.' : 'Bonjour allbusiness224, je souhaite louer un véhicule.')}" target="_blank" rel="noopener" aria-label="Écrire sur WhatsApp">${icone('whatsapp')}</a>` : ''}`;
    }
    barreApplication(pageActive, s);
    brancherInstallation();
    return s;
  }

  /* ---------- Application installée (PWA) : téléphone, tablette, ordinateur ---------- */
  // Application native (Capacitor, Google Play / App Store) : repérée par son pont natif ou par ?source=app-native au lancement
  const NATIF = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) || /[?&]source=app-native\b/.test(location.search) || lireStockageSession('ab224-natif') === '1';
  if (NATIF) ecrireStockageSession('ab224-natif', '1');
  const MODE_APP = NATIF || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let invitationInstall = null;
  if (MODE_APP) document.documentElement.classList.add('mode-app');
  if (NATIF) document.documentElement.classList.add('app-native');
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invitationInstall = e; montrerInstallation(); });
  window.addEventListener('appinstalled', () => { invitationInstall = null; document.querySelectorAll('[data-installer]').forEach((b) => b.classList.add('cache')); notifier(t('Application installée. Retrouvez allbusiness224 sur votre écran d’accueil.'), 'succes'); });
  const montrerInstallation = () => { if (!MODE_APP && (invitationInstall || IOS)) document.querySelectorAll('[data-installer]').forEach((b) => b.classList.remove('cache')); };
  function brancherInstallation() {
    montrerInstallation();
    document.querySelectorAll('[data-installer]').forEach((b) => {
      if (b.dataset.branche) return;
      b.dataset.branche = '1';
      b.addEventListener('click', async () => {
        if (invitationInstall) { invitationInstall.prompt(); await invitationInstall.userChoice; invitationInstall = null; return; }
        // iPhone et iPad : l'installation passe par le bouton Partager de Safari
        modale(`<h2>${icone('telecharger')} ${t('Installer allbusiness224')}</h2>
          <ol class="etapes-install"><li>${t('Ouvrez cette page dans Safari.')}</li><li>${t('Touchez le bouton Partager')} ${icone('partager')}</li>
          <li>${t('Choisissez « Sur l’écran d’accueil ».')}</li><li>${t('Touchez « Ajouter » : l’icône allbusiness224 apparaît avec vos applications.')}</li></ol>
          <div class="actions"><button type="button" class="btn btn-principal" data-fermer>${t('J’ai compris')}</button></div>`);
      });
    });
  }
  /** Barre d'onglets en bas de l'écran, comme une application, sur téléphone dans l'application installée. */
  function barreApplication(pageActive, s) {
    if (!MODE_APP || document.querySelector('.barre-app')) return;
    const page = pageActive || location.pathname.split('/').pop() || 'index.html';
    const compte = s ? (s.role === 'client' ? 'compte.html' : 'admin.html') : 'connexion.html';
    const onglets = [['index.html', 'maison', t('Accueil')], ['vehicules.html', 'voiture', t('Véhicules')], ['suivi.html', 'calendrier', t('Réservation')],
      ['contact.html', 'message', t('Contact')], [compte, 'utilisateur', s ? t('Compte') : t('Connexion')]];
    const nav = document.createElement('nav');
    nav.className = 'barre-app'; nav.setAttribute('aria-label', t('Navigation de l’application'));
    nav.innerHTML = onglets.map(([h, ic, lib]) => `<a href="${h}" ${page === h || (h === 'index.html' && page === '') ? 'aria-current="page"' : ''}>${icone(ic)}<span>${lib}</span></a>`).join('');
    document.body.append(nav);
  }
  // Service worker : cache des fichiers du site et page hors ligne
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); });
  }

  /* ---------- Notifications push (réservations) ----------
     Web Push dans le navigateur ou l'application installée ; plugin natif dans les applications des stores (Capacitor). */
  const pluginNatif = () => (NATIF && window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.PushNotifications) || null;
  const cleNatif = 'ab224-push-jeton';
  const versOctets = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
  /** 'natif', 'web', 'installer' (iPhone/iPad : installer l'application d'abord) ou 'non'. */
  function supportPush() {
    if (pluginNatif()) return 'natif';
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'web';
    if (IOS && !MODE_APP) return 'installer';
    return 'non';
  }
  async function abonnementWeb() { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
  /** 'actif', 'inactif' ou 'refuse' pour le compte connecté sur cet appareil. Réabonne en silence un appareil autorisé mais inconnu du serveur. */
  async function etatPush() {
    const support = supportPush();
    if (support === 'web') {
      if (Notification.permission === 'denied') return 'refuse';
      const sub = await abonnementWeb();
      if (!sub) return 'inactif';
      const e = await Store.push.etat();
      if (!e.adresses.includes(sub.endpoint)) await Store.push.abonner({ canal: 'web', abonnement: sub.toJSON() });
      return 'actif';
    }
    if (support === 'natif') {
      const perm = await pluginNatif().checkPermissions();
      if (perm.receive === 'denied') return 'refuse';
      const jeton = lireStockage(cleNatif);
      if (!jeton || perm.receive !== 'granted') return 'inactif';
      const e = await Store.push.etat();
      if (!e.adresses.includes(jeton)) await Store.push.abonner({ canal: Capacitor.getPlatform() === 'ios' ? 'apns' : 'fcm', jeton });
      return 'actif';
    }
    return support;
  }
  async function activerPush() {
    const support = supportPush();
    if (support === 'web') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error(t('Notifications refusées. Autorisez-les dans les réglages du navigateur pour ce site.'));
      const { cle } = await Store.push.cle();
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const delai = new Promise((_, ko) => setTimeout(() => ko(new Error('delai')), 20000));
        try { sub = await Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(cle) }), delai]); }
        catch (e) { throw new Error(t('Activation impossible pour le moment. Vérifiez votre connexion internet, ou essayez avec Chrome, Edge, Firefox ou Safari.')); }
      }
      await Store.push.abonner({ canal: 'web', abonnement: sub.toJSON() });
      return;
    }
    if (support === 'natif') {
      const P = pluginNatif();
      const perm = await P.requestPermissions();
      if (perm.receive !== 'granted') throw new Error(t('Notifications refusées. Autorisez-les dans les réglages du téléphone pour allbusiness224.'));
      const jeton = await new Promise((ok, ko) => {
        P.addListener('registration', (j) => ok(j.value));
        P.addListener('registrationError', (e) => ko(new Error(e.error || t('Enregistrement impossible.'))));
        P.register();
      });
      ecrireStockage(cleNatif, jeton);
      await Store.push.abonner({ canal: Capacitor.getPlatform() === 'ios' ? 'apns' : 'fcm', jeton });
      return;
    }
    throw new Error(t('Les notifications ne sont pas disponibles sur ce navigateur.'));
  }
  /** Retire cet appareil du compte connecté (désactivation, déconnexion). */
  async function oublierPush() {
    const support = supportPush();
    if (support === 'web') { const sub = await abonnementWeb(); if (sub) await Store.push.desabonner(sub.endpoint); }
    else if (support === 'natif') { const j = lireStockage(cleNatif); if (j) await Store.push.desabonner(j); }
  }
  async function desactiverPush() {
    await oublierPush();
    if (supportPush() === 'web') { const sub = await abonnementWeb(); if (sub) await sub.unsubscribe(); }
  }
  /** Carte « Notifications sur cet appareil » : état, activation, essai. */
  async function cartePush(zone, { equipe = false, invitation = false } = {}) {
    if (!zone) return;
    const texteActif = equipe ? t('Cet appareil reçoit les nouvelles réservations, annulations, paiements à vérifier et demandes.')
      : t('Vous êtes prévenu ici de la confirmation, du paiement, de la remise des clés et la veille du départ et du retour.');
    const rendre = async () => {
      let etat;
      try { etat = await etatPush(); } catch (e) { etat = 'inactif'; }
      if (etat === 'non' || (invitation && etat === 'actif')) { zone.innerHTML = ''; return; }
      const titre = invitation ? (equipe ? t('Alertes de réservation sur cet appareil') : t('Soyez prévenu dès la confirmation')) : t('Notifications sur cet appareil');
      let corps, boutons = '';
      if (etat === 'actif') {
        corps = texteActif;
        boutons = `<button type="button" class="btn btn-contour btn-petit" data-push="essai">${t('Envoyer un essai')}</button><button type="button" class="btn-lien" data-push="off">${t('Désactiver')}</button>`;
      } else if (etat === 'refuse') {
        corps = t('Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur ou du téléphone, puis rechargez la page.');
      } else if (etat === 'installer') {
        corps = t('Sur iPhone et iPad, installez d’abord l’application (Partager > Sur l’écran d’accueil), puis ouvrez-la pour activer les notifications.');
        boutons = `<button type="button" class="btn btn-bleu btn-petit" data-installer>${icone('telecharger')} ${t('Installer l\'application')}</button>`;
      } else {
        corps = equipe ? t('Recevez sur ce téléphone ou cet ordinateur une alerte à chaque nouvelle réservation ou demande.')
          : t('Recevez une notification à la confirmation de votre réservation, au paiement, et un rappel la veille du départ et du retour.');
        boutons = `<button type="button" class="btn btn-bleu btn-petit" data-push="on">${icone('cloche')} ${t('Activer les notifications')}</button>`;
      }
      zone.innerHTML = `<div class="carte-push ${etat === 'actif' ? 'active' : ''}">${icone('cloche')}<div><b>${titre}</b><p>${corps}</p>${boutons ? `<div class="actions-push">${boutons}</div>` : ''}</div></div>`;
      zone.querySelectorAll('[data-installer]').forEach((b) => { b.classList.remove('cache'); });
      brancherInstallation();
    };
    zone.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-push]');
      if (!b) return;
      b.disabled = true;
      try {
        if (b.dataset.push === 'on') { await activerPush(); notifier(t('Notifications activées.'), 'succes'); }
        else if (b.dataset.push === 'off') { await desactiverPush(); notifier(t('Notifications désactivées sur cet appareil.'), 'succes'); }
        else { await Store.push.essai(); notifier(t('Notification d’essai envoyée.'), 'succes'); }
      } catch (err) { notifier(err.message, 'erreur'); }
      b.disabled = false;
      await rendre();
    });
    await rendre();
  }
  // Application native : toucher une notification ouvre la page concernée
  if (pluginNatif()) {
    pluginNatif().addListener('pushNotificationActionPerformed', (a) => {
      const url = a.notification && a.notification.data && a.notification.data.url;
      if (url && url.startsWith('/')) location.href = url;
    });
  }
  const push = { support: supportPush, etat: etatPush, activer: activerPush, desactiver: desactiverPush, oublier: oublierPush, carte: cartePush };

  window.UI = {
    LANGUE, t, devise, icone, echapper, nombre, gnf, dateCourte, dateLongue, heure, dateHeure, dateSimple, param, telLien, waLien,
    illustration, visuelVehicule, caracteristiques, kmLib, transmission, carburantLib,
    STATUTS, PAIEMENTS, MODES, badgeStatut, badgePaiement,
    rechercheParDefaut, lireRecherche, urlRecherche, formulaireRecherche, optionsAgences, optionsHeures, nbJours, localIso,
    notifier, afficherErreurs, effacerErreurs, occupe, modale, habiller, contact: () => contactCache || {}, MODE_APP, brancherInstallation, push,
  };
})();
