/* Document partagé par lien : facture pro forma, facture ou protocole de partenariat.
   Lecture sans compte, impression (PDF par l'impression du navigateur) et réponse en ligne. */
(async function () {
  const { echapper, gnf, nombre, dateSimple, dateHeure, icone, occupe, afficherErreurs, notifier } = UI;
  UI.habiller('');
  const zone = document.getElementById('document'), barre = document.getElementById('barre-document'), zoneReponse = document.getElementById('reponse-document');
  const jeton = new URLSearchParams(location.search).get('d') || '';
  const dateLongue = (d) => (d ? new Date(String(d).length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

  /* Montant en toutes lettres (« Arrêtée la présente facture à la somme de… ») */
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
  const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  let donnees;
  try { donnees = await Store.document(jeton); }
  catch (e) {
    zone.innerHTML = `<div class="feuille centre"><h1>Document introuvable</h1><p class="texte-gris">${echapper(e.message)}</p><p>Le lien est peut-être incomplet : copiez-le en entier depuis le message reçu, ou contactez-nous.</p><a class="btn btn-principal" href="contact.html">Nous contacter</a></div>`;
    return;
  }
  const { genre, entreprise: e, apercu } = donnees;
  let d = donnees.document;

  const entete = (titre, lignes) => `<header class="doc-entete">
      <div class="doc-emetteur"><img src="/assets/logo-symbole.webp" alt="" width="58" height="54">
        <div><b class="doc-raison">${echapper(e.raisonSociale)}</b><span>Location de véhicules en Guinée</span>
        <span>${echapper(e.adresse || '')}</span><span>${[e.telephone, e.email].filter(Boolean).map(echapper).join(' · ')}</span>
        ${e.rccm || e.nif ? `<span>${[e.rccm && `RCCM ${echapper(e.rccm)}`, e.nif && `NIF ${echapper(e.nif)}`].filter(Boolean).join(' · ')}</span>` : ''}</div></div>
      <div class="doc-titre"><h1>${titre}</h1>${lignes.filter(Boolean).map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>
    </header>`;

  function rendreFacture() {
    const pf = d.type === 'proforma';
    document.title = `${pf ? 'Facture pro forma' : 'Facture'} ${d.numero} — ${e.raisonSociale}`;
    const reste = d.totalTtc - d.montantPaye;
    const expiree = pf && d.dateEcheance && d.dateEcheance < new Date().toISOString().slice(0, 10);
    const tampon = { annulee: 'Annulée', payee: 'Payée', acceptee: 'Acceptée', convertie: 'Facturée', refusee: 'Refusée' }[d.statut] || (expiree && d.statut === 'emise' ? 'Expirée' : '');
    zone.innerHTML = `<article class="feuille doc-facture">
      ${tampon ? `<div class="doc-tampon tampon-${d.statut}">${tampon}</div>` : ''}
      ${entete(pf ? 'Facture pro forma' : 'Facture', [['N°', echapper(d.numero)], ['Date', dateSimple(d.dateEmission)],
        d.dateEcheance && [pf ? 'Valable jusqu’au' : 'Échéance', dateSimple(d.dateEcheance)], d.proformaNumero && ['Pro forma', echapper(d.proformaNumero)],
        d.reservationReference && ['Réservation', echapper(d.reservationReference)]])}
      <section class="doc-parties"><div><h2>${pf ? 'Destinataire' : 'Facturé à'}</h2>
        <b>${echapper(d.client.nom)}</b>${d.client.entreprise ? `<span>${echapper(d.client.entreprise)}</span>` : ''}${d.client.adresse ? `<span>${echapper(d.client.adresse)}</span>` : ''}
        ${d.client.telephone || d.client.email ? `<span>${[d.client.telephone, d.client.email].filter(Boolean).map(echapper).join(' · ')}</span>` : ''}${d.client.nif ? `<span>NIF ${echapper(d.client.nif)}</span>` : ''}</div>
        ${d.objet ? `<div><h2>Objet</h2><p>${echapper(d.objet)}</p></div>` : ''}</section>
      <table class="doc-lignes"><thead><tr><th>Désignation</th><th class="num">Quantité</th><th class="num">Prix unitaire</th><th class="num">Montant (GNF)</th></tr></thead><tbody>
        ${d.lignes.map((l) => `<tr><td>${echapper(l.designation)}</td><td class="num">${nombre(l.quantite)}${l.unite ? ' ' + echapper(l.unite) : ''}</td><td class="num">${nombre(l.prixUnitaire)}</td><td class="num">${nombre(Math.round(l.quantite * l.prixUnitaire))}</td></tr>`).join('')}
      </tbody></table>
      <div class="doc-totaux"><table>
        ${d.remise || d.tvaPct ? `<tr><td>Sous-total</td><td class="num">${gnf(d.totalHt + d.remise)}</td></tr>` : ''}
        ${d.remise ? `<tr><td>Remise</td><td class="num">− ${gnf(d.remise)}</td></tr>` : ''}
        ${d.tvaPct ? `<tr><td>Total HT</td><td class="num">${gnf(d.totalHt)}</td></tr><tr><td>TVA ${nombre(d.tvaPct)} %</td><td class="num">${gnf(d.montantTva)}</td></tr>` : ''}
        <tr class="doc-total"><td>Total ${d.tvaPct ? 'TTC' : 'à payer'}</td><td class="num">${gnf(d.totalTtc)}</td></tr>
        ${!pf && d.montantPaye ? `<tr><td>Déjà réglé</td><td class="num">− ${gnf(d.montantPaye)}</td></tr><tr class="doc-total"><td>Reste à payer</td><td class="num">${gnf(reste)}</td></tr>` : ''}
      </table></div>
      <p class="doc-lettres">${pf ? 'Arrêtée la présente offre' : 'Arrêtée la présente facture'} à la somme de <b>${majuscule(enLettres(d.totalTtc))} (${nombre(d.totalTtc)}) francs guinéens</b>${d.tvaPct ? ' toutes taxes comprises' : ''}.</p>
      ${!pf && d.paiements.length ? `<section class="doc-bloc"><h2>Règlements reçus</h2><ul>${d.paiements.map((p) => `<li>${dateSimple(p.date)} · ${echapper({ especes: 'Espèces', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', virement: 'Virement', carte: 'Carte bancaire', cheque: 'Chèque' }[p.mode] || p.mode)}${p.reference ? ` (réf. ${echapper(p.reference)})` : ''} : <b>${gnf(p.montant)}</b></li>`).join('')}</ul></section>` : ''}
      ${d.conditions ? `<section class="doc-bloc"><h2>Conditions</h2><p>${echapper(d.conditions).replace(/\n/g, '<br>')}</p></section>` : ''}
      ${e.banque || e.orangeMoney || e.mtnMomo ? `<section class="doc-bloc"><h2>Modalités de paiement</h2><ul>
        ${e.orangeMoney ? `<li>Orange Money : <b>${echapper(e.orangeMoney)}</b></li>` : ''}${e.mtnMomo ? `<li>MTN Mobile Money : <b>${echapper(e.mtnMomo)}</b></li>` : ''}
        ${e.banque ? `<li>Virement : ${echapper(e.banque)}</li>` : ''}<li>Indiquez le numéro <b>${echapper(d.numero)}</b> en référence de votre paiement.</li></ul></section>` : ''}
      ${pf ? '<p class="doc-mention">Cette facture pro forma est une offre de prix. Elle ne constitue pas une facture et ne donne pas lieu à paiement avant acceptation.</p>' : ''}
      ${d.reponse ? `<p class="doc-acceptation">${icone('check')} Offre ${d.statut === 'refusee' ? 'refusée' : 'acceptée'} en ligne par <b>${echapper(d.reponse.nom)}</b> le ${dateHeure(d.reponse.date)}.</p>` : ''}
      <div class="doc-signatures un"><div><span>Pour ${echapper(e.raisonSociale)}</span><b>${echapper(e.representant)}</b><small>${echapper(e.fonction)}</small></div></div>
    </article>`;
    if (pf && d.statut === 'emise' && !expiree) formulaireReponse('cette offre', false);
    else if (pf && d.statut === 'emise' && expiree) zoneReponse.innerHTML = `<div class="encadre attention">${icone('attention')} Cette offre a expiré. Contactez-nous pour recevoir une offre à jour.</div>`;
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
    document.title = `Protocole de partenariat ${d.numero} — ${e.raisonSociale}`;
    const p = d.partenaire;
    const tampon = { accepte: 'Accepté', refuse: 'Refusé', annule: 'Annulé', brouillon: 'Brouillon' }[d.statut] || '';
    zone.innerHTML = `<article class="feuille doc-protocole">
      ${tampon ? `<div class="doc-tampon tampon-${d.statut}">${tampon}</div>` : ''}
      ${entete('Protocole de partenariat', [['N°', echapper(d.numero)], ['Date', dateSimple(d.envoyeAt || d.createdAt)]])}
      <h2 class="doc-objet">${echapper(d.objet)}</h2>
      <div class="doc-texte">${texteProtocole(d.contenu)}</div>
      <p class="doc-fait">Fait à Conakry, le ${dateLongue(d.reponse?.date || d.envoyeAt || d.createdAt)}, en deux exemplaires originaux.</p>
      <div class="doc-signatures">
        <div><span>Pour ${echapper(e.raisonSociale)}</span><b>${echapper(e.representant)}</b><small>${echapper(e.fonction)}</small></div>
        <div><span>Pour ${echapper(p.raisonSociale)}</span><b>${echapper(p.representant)}</b><small>${echapper(p.fonction || '')}</small>
          ${d.statut === 'accepte' && d.reponse ? `<em class="doc-acceptation">${icone('check')} Lu et approuvé — accepté ${/^Signature hors ligne/.test(d.reponse.nom) ? 'sur papier' : `électroniquement par ${echapper(d.reponse.nom)}${d.reponse.fonction ? `, ${echapper(d.reponse.fonction)}` : ''}`}, le ${dateHeure(d.reponse.date)}</em>` : ''}</div>
      </div>
    </article>`;
    if (d.statut === 'envoye') formulaireReponse('ce protocole', true);
  }

  function formulaireReponse(quoi, avecFonction) {
    if (apercu) { zoneReponse.innerHTML = `<div class="encadre info">${icone('info')} Aperçu de l’équipe : le destinataire verra ici le formulaire pour accepter ou refuser ${quoi} en ligne.</div>`; return; }
    zoneReponse.innerHTML = `<form class="carte-reponse" novalidate>
      <h2>Votre réponse</h2><p class="texte-gris">Acceptez ${quoi} en ligne : votre nom, la date et l’heure sont enregistrés et nous sommes prévenus immédiatement.</p>
      <div class="${avecFonction ? 'double' : ''}"><div class="champ"><label for="r-nom">Nom et prénom</label><input id="r-nom" class="saisie" name="nom" autocomplete="name"></div>
      ${avecFonction ? '<div class="champ"><label for="r-fonction">Fonction</label><input id="r-fonction" class="saisie" name="fonction" autocomplete="organization-title" placeholder="ex. Directeur général"></div>' : ''}</div>
      <div class="champ"><label for="r-com">Commentaire (facultatif)</label><textarea id="r-com" class="saisie" name="commentaire" rows="2"></textarea></div>
      <label class="case mb-1"><input type="checkbox" name="lu"> J’ai lu ${quoi} et je l’accepte (« lu et approuvé »)${avecFonction ? ', en ayant pouvoir d’engager ma structure' : ''}.</label>
      <div class="flex"><button class="btn btn-principal btn-large" type="submit" data-decision="accepter">${icone('check')} Accepter</button>
      <button class="btn btn-contour" type="submit" data-decision="refuser">Refuser</button></div></form>`;
    const f = zoneReponse.querySelector('form');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const decision = ev.submitter?.dataset.decision || 'accepter';
      if (decision === 'refuser' && !confirm(`Refuser ${quoi} ? Vous pouvez aussi nous écrire en commentaire ce qu’il faudrait modifier.`)) return;
      const v = Object.fromEntries(new FormData(f));
      occupe(ev.submitter, async () => {
        try {
          await Store.repondreDocument(jeton, { decision, nom: v.nom, fonction: v.fonction || null, commentaire: v.commentaire || null, ...(v.lu ? { lu: true } : {}) });
          notifier(decision === 'accepter' ? 'Merci ! Votre acceptation est enregistrée.' : 'Votre réponse est enregistrée.', 'succes');
          donnees = await Store.document(jeton); d = donnees.document;
          zoneReponse.innerHTML = `<div class="encadre succes">${icone('check')} ${decision === 'accepter' ? 'Merci, votre acceptation est enregistrée. Notre équipe vous contacte rapidement pour la suite.' : 'Votre réponse est enregistrée. Notre équipe vous contactera.'}</div>`;
          (genre === 'facture' ? rendreFacture : rendreProtocole)();
        } catch (err) { afficherErreurs(f, err); }
      });
    });
  }

  barre.innerHTML = `<a class="btn btn-contour btn-petit" href="contact.html">${icone('telephone')} Une question ?</a>
    <button type="button" class="btn btn-principal btn-petit" id="imprimer">${icone('imprimer')} Imprimer / Enregistrer en PDF</button>`;
  document.getElementById('imprimer').addEventListener('click', () => window.print());
  (genre === 'facture' ? rendreFacture : rendreProtocole)();
})();
