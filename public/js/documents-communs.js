/* Commun à la page document.html (navigateur) et à l'export PDF (serveur, server/lib/pdf-documents.js) :
   libellés des factures et protocoles en français et en anglais, montant en toutes lettres. */
(function (racine) {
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
      question: 'Une question ?', imprimer: 'Imprimer', telecharger: 'Télécharger le PDF',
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
      question: 'Any questions?', imprimer: 'Print', telecharger: 'Download PDF',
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
  /** Montant en lettres dans la langue du document, avec majuscule initiale. */
  const lettres = (n, langue) => majuscule(langue === 'en' ? enWords(n) : enLettres(n));
  racine.AB_DOCS = { TEXTES, enLettres, enWords, lettres };
})(typeof window !== 'undefined' ? window : globalThis);
