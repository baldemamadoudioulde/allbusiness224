/* Document partagé par lien : facture pro forma, facture ou protocole de partenariat.
   Lecture sans compte, impression (PDF par l'impression du navigateur) et réponse en ligne.
   Le document s'affiche dans sa propre langue (français ou anglais), choisie à sa création. */
(async function () {
  const { echapper, icone, occupe, afficherErreurs, notifier } = UI;
  const zone = document.getElementById('document'), barre = document.getElementById('barre-document'), zoneReponse = document.getElementById('reponse-document');
  const jeton = new URLSearchParams(location.search).get('d') || '';
  const surPageAnglaise = location.pathname.startsWith('/en/');

  const { TEXTES, lettres: montantEnLettres } = window.AB_DOCS;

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
      <p class="doc-lettres">${pf ? L.arreteeOffre : L.arreteeFacture} <b>${montantEnLettres(d.totalTtc, langue)} (${nombre(d.totalTtc)}) ${L.francs}</b>${d.tvaPct ? L.ttc : ''}.</p>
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
    <button type="button" class="btn btn-contour btn-petit" id="imprimer">${icone('imprimer')} ${L.imprimer}</button>
    <a class="btn btn-principal btn-petit" href="/api/documents/${encodeURIComponent(jeton)}/pdf" download>${icone('fleche')} ${L.telecharger}</a>`;
  document.getElementById('imprimer').addEventListener('click', () => window.print());
  (genre === 'facture' ? rendreFacture : rendreProtocole)();
})();
