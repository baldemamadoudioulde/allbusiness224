/* Page d'accueil */
(async function () {
  const { icone, echapper, gnf, illustration, urlRecherche, lireRecherche, formulaireRecherche, telLien, waLien } = UI;
  UI.habiller('index.html').then(() => {
    const c = UI.contact();
    const cta = document.getElementById('cta-contact');
    if (c.telephone) cta.insertAdjacentHTML('afterbegin', `<a class="btn btn-blanc btn-large" href="${telLien(c.telephone)}">${icone('telephone')} ${echapper(c.telephone)}</a>`);
    if (c.whatsapp) cta.querySelector('a[href="contact.html"]').outerHTML = `<a class="btn btn-contour btn-large" style="color:#fff;border-color:rgba(255,255,255,.6)" href="${waLien(c.whatsapp, 'Bonjour allbusiness224, je souhaite louer un véhicule.')}" target="_blank" rel="noopener">${icone('whatsapp')} WhatsApp</a>`;
  });
  document.querySelectorAll('[data-icone]').forEach((el) => { el.innerHTML = icone(el.dataset.icone); });
  document.getElementById('visuel-chauffeur').innerHTML = illustration('4x4', 'blanc') + '<div class="centre petit texte-gris mt-1">Land Cruiser, Prado, Hilux : la flotte des longs trajets</div>';

  const r = lireRecherche();
  formulaireRecherche(document.getElementById('recherche'), r, (n) => { location.href = urlRecherche('vehicules.html', n); });

  try {
    const { categories, agences } = await Store.referentiel();
    document.getElementById('chiffre-agences').textContent = agences.length;
    document.getElementById('chiffre-vehicules').textContent = categories.reduce((s, c) => s + c.nbVehicules, 0);
    const pick = categories.find((c) => c.id === 'pick-up');
    if (pick?.prixDepuis) { const p = document.getElementById('pastille-prix'); p.querySelector('b').textContent = gnf(pick.prixDepuis); p.hidden = false; }
    document.getElementById('categories').innerHTML = categories.filter((c) => c.nbVehicules > 0).map((c) => `
      <a class="carte-categorie" href="${urlRecherche('vehicules.html', { ...r, chauffeur: r.chauffeur || c.id === 'minibus' }, { categorie: c.id })}">
        <div class="illus">${illustration(c.id, c.id === 'prestige' || c.id === 'pick-up' ? 'noir' : c.id === 'suv' ? 'gris' : 'blanc')}</div>
        <h3>${echapper(c.nom)}</h3>
        <p>${echapper(c.description)}</p>
        <div class="depuis"><span>dès <b>${gnf(c.prixDepuis)}</b> / jour</span>${icone('fleche')}</div>
      </a>`).join('') || '<p class="vide">La flotte sera bientôt en ligne. Appelez-nous pour réserver.</p>';
  } catch (e) { UI.notifier(e.message, 'erreur'); }
})();
