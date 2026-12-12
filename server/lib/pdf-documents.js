// Export PDF des factures (pro forma et définitives) et des protocoles de partenariat, généré côté serveur.
// Même contenu que la page document.html (libellés et montant en lettres partagés : public/js/documents-communs.js),
// dans la langue du document. Police Helvetica standard des PDF (accents français pris en charge).
import { readFileSync } from 'node:fs';
import PDFDocument from 'pdfkit';
import '../../public/js/documents-communs.js';

const { TEXTES, lettres } = globalThis.AB_DOCS;
const LOGO = readFileSync(new URL('../../public/assets/logo-symbole.png', import.meta.url));
const C = { marine: '#0a2a44', or: '#8e6b3a', gris: '#6b7580', ligne: '#e3e7ec', fond: '#f5f6f8', encre: '#181b20', vert: '#138a55', rouge: '#de2d37' };
const MARGE = 50, LARGEUR = 595.28 - 2 * MARGE, BAS = 841.89 - 60;

// Caractères hors de l'encodage des polices standard (WinAnsi) : remplacés ou retirés
const WINANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const propre = (s) => String(s ?? '')
  .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')
  .replace(/[   ]/g, ' ').replace(/−/g, '-').replace(/≈/g, '~').replace(/[‘‛]/g, '’')
  .replace(/[^\u0000-ÿ]/g, (c) => (WINANSI_EXTRA.includes(c) ? c : ''));

function outils(langue) {
  const LOC = langue === 'en' ? 'en-GB' : 'fr-FR';
  const nombre = (n) => new Intl.NumberFormat(LOC).format(n).replace(/[  ]/g, ' ');
  return {
    L: TEXTES[langue], LOC, nombre,
    gnf: (n) => `${nombre(n)} GNF`,
    dateSimple: (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString(LOC, { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'),
    dateLongue: (v) => (v ? new Date(String(v).length === 10 ? `${v}T12:00:00Z` : v).toLocaleDateString(LOC, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }) : ''),
    dateHeure: (v) => new Date(v).toLocaleString(LOC, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
  };
}

/** Document PDF prêt à remplir ; fin() renvoie le contenu (Buffer) une fois la numérotation des pages écrite. */
function nouveauDocument(titre, auteur) {
  const doc = new PDFDocument({ size: 'A4', margin: MARGE, bufferPages: true, info: { Title: propre(titre), Author: propre(auteur), Creator: 'allbusiness224' } });
  const morceaux = [];
  doc.on('data', (m) => morceaux.push(m));
  const termine = new Promise((ok) => doc.on('end', () => ok(Buffer.concat(morceaux))));
  doc.fin = (piedTexte) => {
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      const y = 841.89 - 38;
      doc.save().moveTo(MARGE, y - 6).lineTo(MARGE + LARGEUR, y - 6).lineWidth(0.5).strokeColor(C.ligne).stroke().restore();
      // Le pied de page est écrit sous la marge basse : on la neutralise le temps de l'écrire
      const margeBas = doc.page.margins.bottom; doc.page.margins.bottom = 0;
      doc.font('Helvetica').fontSize(7.5).fillColor(C.gris)
        .text(propre(piedTexte), MARGE, y, { width: LARGEUR - 60, lineBreak: false })
        .text(`${i + 1} / ${count}`, MARGE + LARGEUR - 60, y, { width: 60, align: 'right', lineBreak: false });
      doc.page.margins.bottom = margeBas;
    }
    doc.end();
    return termine;
  };
  return doc;
}

/** En-tête commun : émetteur à gauche, titre et références à droite, filet marine. */
function entete(doc, e, L, titre, refs) {
  const y0 = MARGE;
  doc.image(LOGO, MARGE, y0, { width: 44 });
  const xT = MARGE + 56;
  doc.font('Helvetica-Bold').fontSize(13).fillColor(C.marine).text(propre(e.raisonSociale), xT, y0, { width: 250 });
  doc.font('Helvetica').fontSize(8.3).fillColor(C.gris);
  const lignes = [L.metier, e.adresse, [e.telephone, e.email].filter(Boolean).join(' · '),
    [e.rccm && `${L.rccm} ${e.rccm}`, e.nif && `${L.nif} ${e.nif}`].filter(Boolean).join(' · ')].filter(Boolean);
  for (const l of lignes) doc.text(propre(l), xT, doc.y + 1, { width: 250 });
  const yGauche = doc.y;

  const xD = MARGE + LARGEUR - 230;
  doc.font('Helvetica-Bold').fontSize(15).fillColor(C.marine).text(propre(titre).toUpperCase(), xD, y0, { width: 230, align: 'right', characterSpacing: 0.6 });
  let y = doc.y + 6;
  for (const [lib, val] of refs.filter(Boolean)) {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.encre);
    const lv = doc.widthOfString(propre(val));
    doc.text(propre(val), xD, y, { width: 230, align: 'right' });
    doc.font('Helvetica').fillColor(C.gris).text(propre(lib), xD, y, { width: 230 - lv - 6, align: 'right' });
    y += 13;
  }
  const yFin = Math.max(yGauche, y) + 10;
  doc.moveTo(MARGE, yFin).lineTo(MARGE + LARGEUR, yFin).lineWidth(2).strokeColor(C.marine).stroke();
  doc.y = yFin + 18; doc.x = MARGE;
}

function tampon(doc, texte, couleur, x, y) {
  if (!texte) return;
  doc.save().rotate(-14, { origin: [x + 70, y + 18] }).opacity(0.55);
  doc.font('Helvetica-Bold').fontSize(18);
  const l = doc.widthOfString(propre(texte).toUpperCase(), { characterSpacing: 2 }) + 28;
  doc.roundedRect(x, y, l, 34, 6).lineWidth(2.5).strokeColor(couleur).stroke();
  doc.fillColor(couleur).text(propre(texte).toUpperCase(), x, y + 9, { width: l, align: 'center', characterSpacing: 2, lineBreak: false });
  doc.restore();
}
const couleurTampon = (statut) => ({ payee: C.vert, acceptee: C.vert, accepte: C.vert, convertie: C.vert, annulee: C.rouge, annule: C.rouge, refusee: C.rouge, refuse: C.rouge }[statut] || C.gris);

/** Saut de page si la hauteur demandée ne tient plus. */
const place = (doc, h) => { if (doc.y + h > BAS) { doc.addPage(); doc.y = MARGE; } };

function titreBloc(doc, texte) {
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(C.or).text(propre(texte).toUpperCase(), MARGE, doc.y, { characterSpacing: 0.8 });
  doc.moveDown(0.25);
}

function signature(doc, x, largeur, lignes) {
  doc.moveTo(x, doc.y).lineTo(x + largeur, doc.y).lineWidth(0.5).strokeColor(C.ligne).stroke();
  const y = doc.y + 8;
  doc.font('Helvetica').fontSize(8).fillColor(C.gris).text(propre(lignes[0]), x, y, { width: largeur });
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C.encre).text(propre(lignes[1]), x, doc.y + 2, { width: largeur });
  if (lignes[2]) doc.font('Helvetica').fontSize(8.5).fillColor(C.gris).text(propre(lignes[2]), x, doc.y + 1, { width: largeur });
  return doc.y;
}

/* ====================================================================== */
/* Facture                                                                 */
/* ====================================================================== */

/** PDF d'une facture (objet au format facturePublique) ; e : infosEntreprise(). */
export async function pdfFacture(f, e) {
  const langue = f.langue === 'en' ? 'en' : 'fr';
  const { L, nombre, gnf, dateSimple, dateHeure } = outils(langue);
  const pf = f.type === 'proforma';
  const titre = pf ? L.proforma : L.facture;
  const doc = nouveauDocument(`${titre} ${f.numero}`, e.raisonSociale);
  const fonction = langue === 'en' ? (e.fonctionEn || e.fonction) : e.fonction;

  entete(doc, e, L, titre, [[L.no, f.numero], [L.date, dateSimple(f.dateEmission)],
    f.dateEcheance && [pf ? L.valable : L.echeance, dateSimple(f.dateEcheance)],
    f.proformaNumero && [L.refProforma, f.proformaNumero], f.reservationReference && [L.reservation, f.reservationReference]]);

  // Destinataire et objet : deux encadrés gris
  const yB = doc.y, lB = (LARGEUR - 16) / 2;
  const client = [f.client.entreprise, f.client.adresse, [f.client.telephone, f.client.email].filter(Boolean).join(' · '), f.client.nif && `${L.nif} ${f.client.nif}`].filter(Boolean);
  const hauteurBloc = (lignes, gras) => {
    doc.font('Helvetica-Bold').fontSize(9.5); let h = 22 + (gras ? doc.heightOfString(propre(gras), { width: lB - 24 }) : 0);
    doc.font('Helvetica').fontSize(9); for (const l of lignes) h += doc.heightOfString(propre(l), { width: lB - 24 }) + 2;
    return h + 10;
  };
  const hB = Math.max(hauteurBloc(client, f.client.nom), f.objet ? hauteurBloc([f.objet]) : 0);
  const bloc = (x, titreB, gras, lignes) => {
    doc.roundedRect(x, yB, lB, hB, 5).fill(C.fond);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(C.or).text(propre(titreB).toUpperCase(), x + 12, yB + 10, { width: lB - 24, characterSpacing: 0.8 });
    if (gras) doc.font('Helvetica-Bold').fontSize(9.5).fillColor(C.encre).text(propre(gras), x + 12, doc.y + 4, { width: lB - 24 });
    doc.font('Helvetica').fontSize(9).fillColor(C.encre);
    for (const l of lignes) doc.text(propre(l), x + 12, doc.y + 2, { width: lB - 24 });
  };
  bloc(MARGE, pf ? L.destinataire : L.factureA, f.client.nom, client);
  if (f.objet) bloc(MARGE + lB + 16, L.objet, null, [f.objet]);
  doc.y = yB + hB + 18;

  // Tableau des prestations
  const cols = [{ l: 245, a: 'left' }, { l: 75, a: 'right' }, { l: 85, a: 'right' }, { l: LARGEUR - 405, a: 'right' }];
  const enteteTableau = () => {
    const y = doc.y;
    doc.rect(MARGE, y, LARGEUR, 20).fill(C.marine);
    let x = MARGE;
    doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#ffffff');
    [L.designation, L.quantite, L.pu, L.montant].forEach((t, i) => { doc.text(propre(t).toUpperCase(), x + 7, y + 6.5, { width: cols[i].l - 14, align: cols[i].a, lineBreak: false }); x += cols[i].l; });
    doc.y = y + 20;
  };
  enteteTableau();
  for (const l of f.lignes) {
    const cellules = [l.designation, `${nombre(l.quantite)}${l.unite ? ` ${l.unite}` : ''}`, nombre(l.prixUnitaire), nombre(Math.round(l.quantite * l.prixUnitaire))];
    doc.font('Helvetica').fontSize(9);
    const h = Math.max(...cellules.map((c, i) => doc.heightOfString(propre(c), { width: cols[i].l - 14 }))) + 14;
    if (doc.y + h > BAS) { doc.addPage(); doc.y = MARGE; enteteTableau(); }
    const y = doc.y; let x = MARGE;
    doc.fillColor(C.encre);
    cellules.forEach((c, i) => { doc.text(propre(c), x + 7, y + 7, { width: cols[i].l - 14, align: cols[i].a }); x += cols[i].l; });
    doc.moveTo(MARGE, y + h).lineTo(MARGE + LARGEUR, y + h).lineWidth(0.5).strokeColor(C.ligne).stroke();
    doc.y = y + h;
  }

  // Totaux, alignés à droite
  doc.moveDown(0.8);
  const lignesTotaux = [];
  if (f.remise || f.tvaPct) lignesTotaux.push([L.sousTotal, gnf(f.totalHt + f.remise)]);
  if (f.remise) lignesTotaux.push([L.remise, `- ${gnf(f.remise)}`]);
  if (f.tvaPct) lignesTotaux.push([L.totalHt, gnf(f.totalHt)], [`${L.tva} ${nombre(f.tvaPct)} %`, gnf(f.montantTva)]);
  lignesTotaux.push([f.tvaPct ? L.totalTtc : L.totalAPayer, gnf(f.totalTtc), true]);
  if (!pf && f.montantPaye) lignesTotaux.push([L.dejaRegle, `- ${gnf(f.montantPaye)}`], [L.reste, gnf(f.totalTtc - f.montantPaye), true]);
  place(doc, lignesTotaux.length * 20 + 10);
  const xT = MARGE + LARGEUR - 250;
  for (const [lib, val, fort] of lignesTotaux) {
    const y = doc.y;
    if (fort) doc.moveTo(xT, y).lineTo(MARGE + LARGEUR, y).lineWidth(1.5).strokeColor(C.marine).stroke();
    doc.font(fort ? 'Helvetica-Bold' : 'Helvetica').fontSize(fort ? 11 : 9.5).fillColor(fort ? C.marine : C.encre);
    doc.text(propre(lib), xT + 8, y + 6, { width: 130 });
    doc.text(propre(val), xT + 130, y + 6, { width: 112, align: 'right' });
    doc.y = y + (fort ? 24 : 19);
  }

  // Montant en lettres
  doc.moveDown(0.8); place(doc, 30);
  doc.font('Helvetica').fontSize(9).fillColor(C.encre).text(`${propre(pf ? L.arreteeOffre : L.arreteeFacture)} `, MARGE, doc.y, { continued: true, width: LARGEUR })
    .font('Helvetica-Bold').text(propre(`${lettres(f.totalTtc, langue)} (${nombre(f.totalTtc)}) ${L.francs}`), { continued: true })
    .font('Helvetica').text(propre(`${f.tvaPct ? L.ttc : ''}.`));

  const section = (titreS, lignes) => {
    doc.moveDown(0.9); place(doc, 18 + lignes.length * 13);
    titreBloc(doc, titreS);
    doc.font('Helvetica').fontSize(8.8).fillColor(C.encre);
    for (const l of lignes) doc.text(propre(l), MARGE, doc.y + 1, { width: LARGEUR });
  };
  if (!pf && f.paiements?.length) section(L.reglements, f.paiements.map((p) => `• ${dateSimple(p.date)} · ${L.modes[p.mode] || p.mode}${p.reference ? ` (${L.ref} ${p.reference})` : ''} : ${gnf(p.montant)}`));
  if (f.conditions) section(L.conditions, f.conditions.split('\n'));
  if (e.banque || e.orangeMoney || e.mtnMomo) {
    section(L.modalites, [e.orangeMoney && `• Orange Money : ${e.orangeMoney}`, e.mtnMomo && `• MTN Mobile Money : ${e.mtnMomo}`,
      e.banque && `• ${L.virement} : ${e.banque}`, `• ${L.referencePaiement(f.numero)}`].filter(Boolean));
  }
  if (pf) { doc.moveDown(0.8); place(doc, 24); doc.font('Helvetica-Oblique').fontSize(8).fillColor(C.gris).text(propre(L.mentionPf), MARGE, doc.y, { width: LARGEUR }); }
  if (f.reponse) {
    doc.moveDown(0.6); place(doc, 16);
    doc.font('Helvetica').fontSize(8.8).fillColor(f.statut === 'refusee' ? C.rouge : C.vert)
      .text(propre(L.offreReponse(f.statut !== 'refusee', f.reponse.nom, dateHeure(f.reponse.date))), MARGE, doc.y, { width: LARGEUR });
  }

  // Signature à droite, tampon d'état à gauche
  doc.moveDown(2); place(doc, 90);
  const ySig = doc.y;
  signature(doc, MARGE + LARGEUR - 200, 200, [`${L.pour} ${e.raisonSociale}`, e.representant, fonction]);
  const expiree = pf && f.statut === 'emise' && f.dateEcheance && f.dateEcheance < new Date().toISOString().slice(0, 10);
  const etat = f.statut !== 'emise' ? L.tampons[f.statut] : (expiree ? L.tampons.expiree : '');
  tampon(doc, etat, couleurTampon(f.statut), MARGE + 10, ySig + 10);

  return doc.fin(`${e.raisonSociale} · ${titre} ${f.numero}${e.rccm ? ` · ${L.rccm} ${e.rccm}` : ''}${e.nif ? ` · ${L.nif} ${e.nif}` : ''}`);
}

/* ====================================================================== */
/* Protocole                                                               */
/* ====================================================================== */

/** PDF d'un protocole (objet au format protocolePublic). */
export async function pdfProtocole(p, e) {
  const langue = p.langue === 'en' ? 'en' : 'fr';
  const { L, dateSimple, dateLongue, dateHeure } = outils(langue);
  const doc = nouveauDocument(`${L.protocole} ${p.numero}`, e.raisonSociale);
  const fonction = langue === 'en' ? (e.fonctionEn || e.fonction) : e.fonction;
  entete(doc, e, L, L.protocole, [[L.no, p.numero], [L.date, dateSimple(p.envoyeAt || p.createdAt)]]);

  doc.font('Helvetica-Bold').fontSize(11.5).fillColor(C.marine).text(propre(p.objet), MARGE + 20, doc.y, { width: LARGEUR - 40, align: 'center' });
  doc.moveDown(1);

  let liste = false;
  for (const brute of String(p.contenu).split('\n')) {
    const l = brute.trim();
    if (!l) { if (liste) doc.moveDown(0.2); liste = false; continue; }
    if (/^article\s+\S+\s*[–—-]/i.test(l)) {
      doc.moveDown(0.6); place(doc, 40);
      doc.font('Helvetica-Bold').fontSize(10).fillColor(C.marine).text(propre(l), MARGE, doc.y, { width: LARGEUR });
      doc.moveDown(0.25);
    } else if (/^[-•]\s+/.test(l)) {
      place(doc, 14); liste = true;
      const y = doc.y;
      doc.font('Helvetica').fontSize(9.3).fillColor(C.encre).text('•', MARGE + 6, y);
      doc.text(propre(l.replace(/^[-•]\s+/, '')), MARGE + 18, y, { width: LARGEUR - 18, align: 'justify', lineGap: 1.5 });
      doc.moveDown(0.15);
    } else {
      place(doc, 14);
      doc.font('Helvetica').fontSize(9.3).fillColor(C.encre).text(propre(l), MARGE, doc.y, { width: LARGEUR, align: 'justify', lineGap: 1.5 });
      doc.moveDown(0.35);
    }
  }

  doc.moveDown(1); place(doc, 150);
  doc.font('Helvetica').fontSize(9.3).fillColor(C.encre).text(propre(L.faitA(dateLongue(p.reponse?.date || p.envoyeAt || p.createdAt))), MARGE, doc.y, { width: LARGEUR });
  doc.moveDown(1.6);
  const ySig = doc.y, lS = (LARGEUR - 40) / 2, x2 = MARGE + lS + 40;
  const finGauche = signature(doc, MARGE, lS, [`${L.pour} ${e.raisonSociale}`, e.representant, fonction]);
  doc.y = ySig;
  let finDroite = signature(doc, x2, lS, [`${L.pour} ${p.partenaire.raisonSociale}`, p.partenaire.representant, p.partenaire.fonction]);
  if (p.statut === 'accepte' && p.reponse) {
    const horsLigne = /^Signature hors ligne/.test(p.reponse.nom || '');
    const qui = horsLigne ? L.surPapier : L.electroniquement(`${p.reponse.nom}${p.reponse.fonction ? `, ${p.reponse.fonction}` : ''}`);
    doc.font('Helvetica').fontSize(8.3).fillColor(C.vert).text(propre(L.luApprouve(qui, dateHeure(p.reponse.date))), x2, finDroite + 6, { width: lS });
    finDroite = doc.y;
  }
  const etat = ['accepte', 'refuse', 'annule', 'brouillon'].includes(p.statut) ? L.tampons[p.statut] : '';
  tampon(doc, etat, couleurTampon(p.statut), MARGE + 10, Math.max(finGauche, ySig + 50) + 14);
  doc.y = Math.max(finGauche, finDroite) + 60;

  return doc.fin(`${e.raisonSociale} · ${L.protocole} ${p.numero} · ${propre(p.partenaire.raisonSociale)}`);
}
