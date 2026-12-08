/* Pages simples : suivi, agences, entreprises, contact, pages légales. */
(async function () {
  const { icone, echapper, afficherErreurs, occupe, notifier, telLien, waLien, urlRecherche, rechercheParDefaut } = UI;
  const page = document.querySelector('main')?.dataset.page || '';
  await UI.habiller(page);
  document.querySelectorAll('[data-icone]').forEach((el) => el.insertAdjacentHTML('afterbegin', icone(el.dataset.icone)));

  const fs = document.getElementById('f-suivi');
  fs?.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try {
      const ref = fs.reference.value.trim().toUpperCase();
      await Store.suivi(ref, fs.telephone.value);
      location.href = `reservation.html?ref=${encodeURIComponent(ref)}&tel=${encodeURIComponent(fs.telephone.value)}`;
    } catch (err) { afficherErreurs(fs, err); }
  }); });

  const la = document.getElementById('liste-agences');
  if (la) {
    const { agences } = await Store.referentiel();
    la.innerHTML = agences.map((a) => `<article class="carte-agence">
      <h3>${icone(a.aeroport ? 'avion' : 'lieu')} ${echapper(a.nom)}</h3>
      <div class="ligne">${icone('lieu')}<span>${echapper(a.adresse)}</span></div>
      <div class="ligne">${icone('horloge')}<span>${echapper(a.horaires)}</span></div>
      ${a.telephone ? `<div class="ligne">${icone('telephone')}<a href="${telLien(a.telephone)}">${echapper(a.telephone)}</a></div>` : ''}
      <a class="btn btn-bleu btn-petit mt-1" style="align-self:flex-start" href="${urlRecherche('vehicules.html', { ...rechercheParDefaut(), agence: a.id })}">Voir les véhicules</a>
    </article>`).join('');
  }

  const bc = document.getElementById('boutons-contact');
  if (bc) {
    const c = UI.contact();
    bc.innerHTML = `${c.whatsapp ? `<a class="btn btn-principal" href="${waLien(c.whatsapp, 'Bonjour allbusiness224')}" target="_blank" rel="noopener">${icone('whatsapp')} WhatsApp</a>` : ''}
      ${c.telephone ? `<a class="btn btn-contour" href="${telLien(c.telephone)}">${icone('telephone')} ${echapper(c.telephone)}</a>` : ''}
      <p class="petit texte-gris" style="width:100%">${icone('horloge', '').replace('<svg', '<svg style="width:16px;display:inline;vertical-align:-3px"')} ${echapper(c.horaires || '')}</p>`;
  }

  const fd = document.getElementById('f-demande');
  fd?.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    const d = Object.fromEntries(new FormData(fd));
    try {
      await Store.envoyerDemande({ ...d, type: fd.dataset.type, email: d.email || null, entreprise: d.entreprise || null, vehicules: d.vehicules ? Number(d.vehicules) : null });
      fd.innerHTML = `<div class="encadre succes">${icone('check')}<span><b>Merci, votre demande est bien envoyée.</b><br>Notre équipe vous recontacte très vite au numéro indiqué.</span></div>`;
    } catch (err) { afficherErreurs(fd, err); }
  }); });
})();
