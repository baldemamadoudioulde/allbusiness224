/* Document partagé par lien : facture pro forma, facture ou protocole de partenariat.
   Lecture sans compte, impression (PDF par l'impression du navigateur) et réponse en ligne.
   Le document s'affiche dans sa propre langue (français ou anglais), choisie à sa création. */
(async function () {
  const { echapper, icone, occupe, afficherErreurs, notifier } = UI;
  const zone = document.getElementById('document'), barre = document.getElementById('barre-document'), zoneReponse = document.getElementById('reponse-document');
  const jeton = new URLSearchParams(location.search).get('d') || '';
  const surPageAnglaise = location.pathname.startsWith('/en/');

  const TEXTES = {
    fr: {
      introuvable: 'Document introuvable', lienIncomplet: 'Le lien est peut-être incomplet : copiez-le en entier depuis le message reçu, ou contactez-nous.', contacter: 'Nous contacter',
      metier: 'Location de véhicules en Guinée', proforma: 'Facture pro forma', facture: 'Facture', protocole: 'Protocole de partenariat',
      no: 'N°', date: 'Date', valable: 'Valable jusqu’au', echeance: 'Échéance', refProforma: 'Pro forma', reservation: 'Réservation',
      destinataire: 'Destinataire', factureA: 'Facturé à', objet: 'Objet', nif: 'NIF', rccm: 'RCCM',
      designation: 'Désignation', quantite: 'Quantité', pu: 'Prix unitaire', montant: 'Montant (GNF)',
      sousTotal: 'Sous-total', remise: 'Remise', totalHt: 'Total HT', tva: 'TVA', totalTtc: 'Total TTC', totalAPayer: 'Total à payer', dejaRegle: 'Déjà réglé', reste: 'Reste à payer',
      arreteeOffre: 'Arrêtée la présente offre à la somme de', arreteeFacture: 'Arrêtée la présente facture à la somme de', francs: 'francs guinéens', ttc: ' toutes taxes comprises',
      reglements: 'Règlements reçus', ref: 'réf.', conditions: 'Conditions', modalites: 'Modalités de paiement', virement: 'Virement', referencePaiement: (n) => `Indiquez le numéro <b>${n}</b> en référence de votre paiement.`,
      mentionPf: 'Cette facture pro forma est une offre de prix. Elle ne constitue pas une facture et ne donne pas lieu à paiement avant acceptation.',
      offreReponse: (ok, nom, quand) => `Offre ${ok ? 'acceptée' : 'refusée'} en ligne par <b>${nom}</b> le ${quand}.`,
      pour: 'Pour', faitA: (d) => `Fait à Conakry, le ${d}, en deux exemplaires originaux.`,
      luApprouve: (mode, quand) => `Lu et approuvé — accepté ${mode}, le ${quand}`, surPapier: 'sur papier', electroniquement: (n) => `électroniquement par ${n}`,
      tampons: { annulee: 'Annulée', payee: 'Payée', acceptee: 'Acceptée', convertie: 'Facturée', refusee: 'Refusée', expiree: 'Expirée', accepte: 'Accepté', refuse: 'Refusé', annule: 'Annulé', brouillon: 'Brouillon' },
      expiree: 'Cette offre a expiré. Contactez-nous pour recevoir une offre à jour.',
      apercu: (q) => `Aperçu de l’équipe : le destinataire verra ici le formulaire pour accepter ou refuser ${q} en ligne.`,
      cetteOffre: 'cette offre', ceProtocole: 'ce protocole', votreReponse: 'Votre réponse',
      explication: (q) => `Acceptez ${q} en ligne : votre nom, la date et l’heure sont enregistrés et nous sommes prévenus immédiatement.`,
      nom: 'Nom et prénom', fonction: 'Fonction', exFonction: 'ex. Directeur général', commentaire: 'Commentaire (facultatif)',
      lu: (q, engage) => `J’ai lu ${q} et je l’accepte (« lu et approuvé »)${engage ? ', en ayant pouvoir d’engager ma structure' : ''}.`,
      accepter: 'Accepter', refuser: 'Refuser', confirmerRefus: (q) => `Refuser ${q} ? Vous pouvez aussi nous écrire en commentaire ce qu’il faudrait modifier.`,
      merciAccept: 'Merci, votre acceptation est enregistrée. Notre équipe vous contacte rapidement pour la suite.', merciRefus: 'Votre réponse est enregistrée. Notre équipe vous contactera.',
      notifAccept: 'Merci ! Votre acceptation est enregistrée.', notifRefus: 'Votre réponse est enregistrée.',
      question: 'Une question ?', imprimer: 'Imprimer / Enregistrer en PDF',
      modes: { especes: 'Espèces', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', virement: 'Virement', carte: 'Carte bancaire', cheque: 'Chèque' },
    },
    en: {
      introuvable: 'Document not found', lienIncomplet: 'The link may be incomplete: copy it in full from the message you received, or contact us.', contacter: 'Contact us',
      metier: 'Vehicle rental in Guinea', proforma: 'Pro forma invoice', facture: 'Invoice', protocole: 'Partnership agreement',
      no: 'No.', date: 'Date', valable: 'Valid until', echeance: 'Due date', refProforma: 'Pro forma', reservation: 'Booking',
      destinataire: 'To', factureA: 'Bill to', objet: 'Subject', nif: 'Tax ID (NIF)', rccm: 'RCCM',
      designation: 'Description', quantite: 'Quantity', pu: 'Unit price', montant: 'Amount (GNF)',
      sousTotal: 'Subtotal', remise: 'Discount', totalHt: 'Total excl. VAT', tva: 'VAT', totalTtc: 'Total incl. VAT', totalAPayer: 'Total due', dejaRegle: 'Already paid', reste: 'Balance due',
      arreteeOffre: 'This offer amounts to', arreteeFacture: 'This invoice amounts to', francs: 'Guinean francs', ttc: ', all taxes included',
      reglements: 'Payments received', ref: 'ref.', conditions: 'Terms', modalites: 'Payment details', virement: 'Bank transfer', referencePaiement: (n) => `Please quote number <b>${n}</b> as your payment reference.`,
      mentionPf: 'This pro forma invoice is a price offer. It is not an invoice and no payment is due before acceptance.',
      offreReponse: (ok, nom, quand) => `Offer ${ok ? 'accepted' : 'declined'} online by <b>${nom}</b> on ${quand}.`,
      pour: 'For', faitA: (d) => `Done in Conakry on ${d}, in two original copies.`,
      luApprouve: (mode, quand) => `Read and approved — accepted ${mode} on ${quand}`, surPapier: 'on paper', electroniquement: (n) => `electronically by ${n}`,
      tampons: { annulee: 'Cancelled', payee: 'Paid', acceptee: 'Accepted', convertie: 'Invoiced', refusee: 'Declined', expiree: 'Expired', accepte: 'Accepted', refuse: 'Declined', annule: 'Cancelled', brouillon: 'Draft' },
      expiree: 'This offer has expired. Please contact us for an updated offer.',
      apercu: (q) => `Team preview: the recipient will see the form to accept or decline ${q} online here.`,
      cetteOffre: 'this offer', ceProtocole: 'this agreement', votreReponse: 'Your reply',
      explication: (q) => `Accept ${q} online: your name, the date and time are recorded and we are notified immediately.`,
      nom: 'Full name', fonction: 'Position', exFonction: 'e.g. Managing Director', commentaire: 'Comment (optional)',
      lu: (q, engage) => `I have read ${q} and accept it (“read and approved”)${engage ? ', and I am authorised to commit my organisation' : ''}.`,
      accepter: 'Accept', refuser: 'Decline', confirmerRefus: (q) => `Decline ${q}? You can also tell us in the comment what should be changed.`,
      merciAccept: 'Thank you, your acceptance has been recorded. Our team will contact you shortly about next steps.', merciRefus: 'Your reply has been recorded. Our team will contact you.',
      notifAccept: 'Thank you! Your acceptance has been recorded.', notifRefus: 'Your reply has been recorded.',
      question: 'Any questions?', imprimer: 'Print / Save as PDF',
      modes: { especes: 'Cash', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', virement: 'Bank transfer', carte: 'Bank card', cheque: 'Cheque' },
    },
  };

  /* Montant en toutes lettres, en français… */
  const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
  const D = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 8: 'quatre-vingt' };
  function moinsDeCent(n, final) {
    if (n <= 16) return U[n];
    if (n < 20) return `dix-${U[n - 10]}`;
    let dz = Math.floor(n / 10), r = n % 10;
    if (dz === 7 || dz === 9) { dz -= 1; r += 10; }
    if (r === 0) return dz === 8 && final ? 'quatre-vingts' : D[dz];
    if ((r === 1 || r === 11) && dz !== 8) return `${D[dz]} et ${moinsDeCent(r)}`;
    return `${D[dz]}-${moinsDeCent(r)}`;
  }
  function moinsDeMille(n, final) {
    const c = Math.floor(n / 100), r = n % 100;
    const reste = r ? moinsDeCent(r, final) : '';
    if (!c) return reste;
    const cent = c === 1 ? 'cent' : `${U[c]} cent${!r && final ? 's' : ''}`;
    return reste ? `${cent} ${reste}` : cent;
  }
  function enLettres(n) {
    n = Math.round(Math.abs(n));
    if (!n) return 'zéro';
    const parties = [];
    const md = Math.floor(n / 1e9), mi = Math.floor((n % 1e9) / 1e6), mil = Math.floor((n % 1e6) / 1e3), r = n % 1e3;
    if (md) parties.push(`${moinsDeMille(md, true)} milliard${md > 1 ? 's' : ''}`);
    if (mi) parties.push(`${moinsDeMille(mi, true)} million${mi > 1 ? 's' : ''}`);
    if (mil) parties.push(mil === 1 ? 'mille' : `${moinsDeMille(mil, false)} mille`);
    if (r) parties.push(moinsDeMille(r, true));
    return parties.join(' ');
  }
  /* … et en anglais (usage britannique : « one hundred and five ») */
  const UN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const DIZ = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const enDessousDeMille = (n) => {
    const c = Math.floor(n / 100), r = n % 100;
    const dizaines = r < 20 ? (r ? UN[r] : '') : DIZ[Math.floor(r / 10)] + (r % 10 ? `-${UN[r % 10]}` : '');
    return [c ? `${UN[c]} hundred` : '', dizaines].filter(Boolean).join(c && r ? ' and ' : '');
  };
  function enWords(n) {
    n = Math.round(Math.abs(n));
    if (!n) return 'zero';
    const echelles = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    const parties = [];
    for (const [v, nom] of echelles) { const q = Math.floor(n / v); if (q) { parties.push(`${enDessousDeMille(q)} ${nom}`); n %= v; } }
    if (n) parties.push((parties.length && n < 100 ? 'and ' : '') + enDessousDeMille(n));
    return parties.join(' ');
  }
  const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  let donnees;
  try { donnees = await Store.document(jeton); }
  catch (e) {
    const L = TEXTES[surPageAnglaise ? 'en' : 'fr'];
    UI.habiller('');
    zone.innerHTML = `<div class="feuille centre"><h1>${L.introuvable}</h1><p>${L.lienIncomplet}</p><a class="btn btn-principal" href="contact.html">${L.contacter}</a></div>`;
    return;
  }
  const { genre, entreprise: e, apercu } = donnees;
  let d = donnees.document;
  const langue = d.langue === 'en' ? 'en' : 'fr';
  // La page s'ouvre dans la langue du document (en-tête, pied de page et formulaire compris)
  if ((langue === 'en') !== surPageAnglaise) { location.replace(`${langue === 'en' ? '/en' : ''}/document.html${location.search}`); return; }
  UI.habiller('');
  const L = TEXTES[langue], LOC = langue === 'en' ? 'en-GB' : 'fr-FR';
  const nombre = (n) => new Intl.NumberFormat(LOC).format(n).replace(/[  ]/g, ' ');
  const gnf = (n) => `${nombre(n)} GNF`;
  const dateSimple = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString(LOC, { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
  const dateLongue = (v) => (v ? new Date(String(v).length === 10 ? `${v}T12:00:00Z` : v).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const dateHeure = (v) => new Date(v).toLocaleString(LOC, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fonctionEntreprise = langue === 'en' ? (e.fonctionEn || e.fonction) : e.fonction;

  const entete = (titre, lignes) => `<header class="doc-entete">
      <div class="doc-emetteur"><img src="/assets/logo-symbole.webp" alt="" width="58" height="54">
        <div><b class="doc-raison">${echapper(e.raisonSociale)}</b><span>${L.metier}</span>
        <span>${echapper(e.adresse || '')}</span><span>${[e.telephone, e.email].filter(Boolean).map(echapper).join(' · ')}</span>
        ${e.rccm || e.nif ? `<span>${[e.rccm && `${L.rccm} ${echapper(e.rccm)}`, e.nif && `${L.nif} ${echapper(e.nif)}`].filter(Boolean).join(' · ')}</span>` : ''}</div></div>
      <div class="doc-titre"><h1>${titre}</h1>${lignes.filter(Boolean).map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    </header>`;

  function rendreFacture() {
    const pf = d.type === 'proforma';
    document.title = `${pf ? L.proforma : L.facture} ${d.numero} — ${e.raisonSociale}`;
    const reste = d.totalTtc - d.montantPaye;
    const expiree = pf && d.dateEcheance && d.dateEcheance < new Date().toISOString().slice(0, 10);
    const tampon = L.tampons[d.statut] && d.statut !== 'emise' ? L.tampons[d.statut] : (expiree && d.statut === 'emise' ? L.tampons.expiree : '');
    const lettres = langue === 'en' ? enWords(d.totalTtc) : enLettres(d.totalTtc);
    zone.innerHTML = `<article class="feuille doc-facture" lang="${langue}">
      ${tampon ? `<div class="doc-tampon tampon-${d.statut}">${tampon}</div>` : ''}
      ${entete(pf ? L.proforma : L.facture, [[L.no, echapper(d.numero)], [L.date, dateSimple(d.dateEmission)],
        d.dateEcheance && [pf ? L.valable : L.echeance, dateSimple(d.dateEcheance)], d.proformaNumero && [L.refProforma, echapper(d.proformaNumero)],
        d.reservationReference && [L.reservation, echapper(d.reservationReference)]])}
      <section class="doc-parties"><div><h2>${pf ? L.destinataire : L.factureA}</h2>
        <b>${echapper(d.client.nom)}</b>${d.client.entreprise ? `<span>${echapper(d.client.entreprise)}</span>` : ''}${d.client.adresse ? `<span>${echapper(d.client.adresse)}</span>` : ''}
        ${d.client.telephone || d.client.email ? `<span>${[d.client.telephone, d.client.email].filter(Boolean).map(echapper).join(' · ')}</span>` : ''}${d.client.nif ? `<span>${L.nif} ${echapper(d.client.nif)}</span>` : ''}</div>
        ${d.objet ? `<div><h2>${L.objet}</h2><p>${echapper(d.objet)}</p></div>` : ''}</section>
      <table class="doc-lignes"><thead><tr><th>${L.designation}</th><th class="num">${L.quantite}</th><th class="num">${L.pu}</th><th class="num">${L.montant}</th></tr></thead><tbody>
        ${d.lignes.map((l) => `<tr><td>${echapper(l.designation)}</td><td class="num">${nombre(l.quantite)}${l.unite ? ' ' + echapper(l.unite) : ''}</td><td class="num">${nombre(l.prixUnitaire)}</td><td class="num">${nombre(Math.round(l.quantite * l.prixUnitaire))}</td></tr>`).join('')}
      </tbody></table>
      <div class="doc-totaux"><table>
        ${d.remise || d.tvaPct ? `<tr><td>${L.sousTotal}</td><td class="num">${gnf(d.totalHt + d.remise)}</td></tr>` : ''}
        ${d.remise ? `<tr><td>${L.remise}</td><td class="num">− ${gnf(d.remise)}</td></tr>` : ''}
        ${d.tvaPct ? `<tr><td>${L.totalHt}</td><td class="num">${gnf(d.totalHt)}</td></tr><tr><td>${L.tva} ${nombre(d.tvaPct)} %</td><td class="num">${gnf(d.montantTva)}</td></tr>` : ''}
        <tr class="doc-total"><td>${d.tvaPct ? L.totalTtc : L.totalAPayer}</td><td class="num">${gnf(d.totalTtc)}</td></tr>
        ${!pf && d.montantPaye ? `<tr><td>${L.dejaRegle}</td><td class="num">− ${gnf(d.montantPaye)}</td></tr><tr class="doc-total"><td>${L.reste}</td><td class="num">${gnf(reste)}</td></tr>` : ''}
      </table></div>
      <p class="doc-lettres">${pf ? L.arreteeOffre : L.arreteeFacture} <b>${majuscule(lettres)} (${nombre(d.totalTtc)}) ${L.francs}</b>${d.tvaPct ? L.ttc : ''}.</p>
      ${!pf && d.paiements.length ? `<section class="doc-bloc"><h2>${L.reglements}</h2><ul>${d.paiements.map((p) => `<li>${dateSimple(p.date)} · ${echapper(L.modes[p.mode] || p.mode)}${p.reference ? ` (${L.ref} ${echapper(p.reference)})` : ''} : <b>${gnf(p.montant)}</b></li>`).join('')}</ul></section>` : ''}
      ${d.conditions ? `<section class="doc-bloc"><h2>${L.conditions}</h2><p>${echapper(d.conditions).replace(/\n/g, '<br>')}</p></section>` : ''}
      ${e.banque || e.orangeMoney || e.mtnMomo ? `<section class="doc-bloc"><h2>${L.modalites}</h2><ul>
        ${e.orangeMoney ? `<li>Orange Money : <b>${echapper(e.orangeMoney)}</b></li>` : ''}${e.mtnMomo ? `<li>MTN Mobile Money : <b>${echapper(e.mtnMomo)}</b></li>` : ''}
        ${e.banque ? `<li>${L.virement} : ${echapper(e.banque)}</li>` : ''}<li>${L.referencePaiement(echapper(d.numero))}</li></ul></section>` : ''}
      ${pf ? `<p class="doc-mention">${L.mentionPf}</p>` : ''}
      ${d.reponse ? `<p class="doc-acceptation">${icone('check')} ${L.offreReponse(d.statut !== 'refusee', echapper(d.reponse.nom), dateHeure(d.reponse.date))}</p>` : ''}
      <div class="doc-signatures un"><div><span>${L.pour} ${echapper(e.raisonSociale)}</span><b>${echapper(e.representant)}</b><small>${echapper(fonctionEntreprise)}</small></div></div>
    </article>`;
    if (pf && d.statut === 'emise' && !expiree) formulaireReponse(L.cetteOffre, false);
    else if (pf && d.statut === 'emise' && expiree) zoneReponse.innerHTML = `<div class="encadre attention">${icone('attention')} ${L.expiree}</div>`;
  }

  function texteProtocole(contenu) {
    let html = '', liste = [];
    const fermerListe = () => { if (liste.length) { html += `<ul>${liste.map((l) => `<li>${echapper(l)}</li>`).join('')}</ul>`; liste = []; } };
    for (const brute of contenu.split('\n')) {
      const l = brute.trim();
      if (!l) { fermerListe(); continue; }
      if (/^article\s+\S+\s*[–—-]/i.test(l)) { fermerListe(); html += `<h3>${echapper(l)}</h3>`; }
      else if (/^[-•]\s+/.test(l)) liste.push(l.replace(/^[-•]\s+/, ''));
      else { fermerListe(); html += `<p>${echapper(l)}</p>`; }
    }
    fermerListe();
    return html;
  }

  function rendreProtocole() {
    document.title = `${L.protocole} ${d.numero} — ${e.raisonSociale}`;
    const p = d.partenaire;
    const tampon = ['accepte', 'refuse', 'annule', 'brouillon'].includes(d.statut) ? L.tampons[d.statut] : '';
    const horsLigne = /^Signature hors ligne/.test(d.reponse?.nom || '');
    zone.innerHTML = `<article class="feuille doc-protocole" lang="${langue}">
      ${tampon ? `<div class="doc-tampon tampon-${d.statut}">${tampon}</div>` : ''}
      ${entete(L.protocole, [[L.no, echapper(d.numero)], [L.date, dateSimple(d.envoyeAt || d.createdAt)]])}
      <h2 class="doc-objet">${echapper(d.objet)}</h2>
      <div class="doc-texte">${texteProtocole(d.contenu)}</div>
      <p class="doc-fait">${L.faitA(dateLongue(d.reponse?.date || d.envoyeAt || d.createdAt))}</p>
      <div class="doc-signatures">
        <div><span>${L.pour} ${echapper(e.raisonSociale)}</span><b>${echapper(e.representant)}</b><small>${echapper(fonctionEntreprise)}</small></div>
        <div><span>${L.pour} ${echapper(p.raisonSociale)}</span><b>${echapper(p.representant)}</b><small>${echapper(p.fonction || '')}</small>
          ${d.statut === 'accepte' && d.reponse ? `<em class="doc-acceptation">${icone('check')} ${L.luApprouve(horsLigne ? L.surPapier : L.electroniquement(`${echapper(d.reponse.nom)}${d.reponse.fonction ? `, ${echapper(d.reponse.fonction)}` : ''}`), dateHeure(d.reponse.date))}</em>` : ''}</div>
      </div>
    </article>`;
    if (d.statut === 'envoye') formulaireReponse(L.ceProtocole, true);
  }

  function formulaireReponse(quoi, avecFonction) {
    if (apercu) { zoneReponse.innerHTML = `<div class="encadre info">${icone('info')} ${L.apercu(quoi)}</div>`; return; }
    zoneReponse.innerHTML = `<form class="carte-reponse" novalidate>
      <h2>${L.votreReponse}</h2><p class="texte-gris">${L.explication(quoi)}</p>
      <div class="${avecFonction ? 'double' : ''}"><div class="champ"><label for="r-nom">${L.nom}</label><input id="r-nom" class="saisie" name="nom" autocomplete="name"></div>
      ${avecFonction ? `<div class="champ"><label for="r-fonction">${L.fonction}</label><input id="r-fonction" class="saisie" name="fonction" autocomplete="organization-title" placeholder="${L.exFonction}"></div>` : ''}</div>
      <div class="champ"><label for="r-com">${L.commentaire}</label><textarea id="r-com" class="saisie" name="commentaire" rows="2"></textarea></div>
      <label class="case mb-1"><input type="checkbox" name="lu"> ${L.lu(quoi, avecFonction)}</label>
      <div class="flex"><button class="btn btn-principal btn-large" type="submit" data-decision="accepter">${icone('check')} ${L.accepter}</button>
      <button class="btn btn-contour" type="submit" data-decision="refuser">${L.refuser}</button></div></form>`;
    const f = zoneReponse.querySelector('form');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const decision = ev.submitter?.dataset.decision || 'accepter';
      if (decision === 'refuser' && !confirm(L.confirmerRefus(quoi))) return;
      const v = Object.fromEntries(new FormData(f));
      occupe(ev.submitter, async () => {
        try {
          await Store.repondreDocument(jeton, { decision, nom: v.nom, fonction: v.fonction || null, commentaire: v.commentaire || null, ...(v.lu ? { lu: true } : {}) });
          notifier(decision === 'accepter' ? L.notifAccept : L.notifRefus, 'succes');
          donnees = await Store.document(jeton); d = donnees.document;
          zoneReponse.innerHTML = `<div class="encadre succes">${icone('check')} ${decision === 'accepter' ? L.merciAccept : L.merciRefus}</div>`;
          (genre === 'facture' ? rendreFacture : rendreProtocole)();
        } catch (err) { afficherErreurs(f, err); }
      });
    });
  }

  barre.innerHTML = `<a class="btn btn-contour btn-petit" href="contact.html">${icone('telephone')} ${L.question}</a>
    <button type="button" class="btn btn-principal btn-petit" id="imprimer">${icone('imprimer')} ${L.imprimer}</button>`;
  document.getElementById('imprimer').addEventListener('click', () => window.print());
  (genre === 'facture' ? rendreFacture : rendreProtocole)();
})();
