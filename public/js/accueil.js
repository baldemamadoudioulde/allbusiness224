/* Page d'accueil */
(async function () {
  const { icone, echapper, gnf, illustration, urlRecherche, lireRecherche, formulaireRecherche, telLien, waLien } = UI;
  UI.habiller('index.html').then(() => {
    const c = UI.contact();
    const cta = document.getElementById('cta-contact');
    if (c.telephone) cta.insertAdjacentHTML('afterbegin', `<a class="btn btn-blanc btn-large" href="${telLien(c.telephone)}">${icone('telephone')} ${echapper(c.telephone)}</a>`);
    if (c.whatsapp) cta.querySelector('a[href="contact.html"]').outerHTML = `<a class="btn btn-contour btn-large" style="color:#fff;border-color:rgba(255,255,255,.6)" href="${waLien(c.whatsapp, UI.LANGUE === 'en' ? 'Hello allbusiness224, I would like to rent a vehicle.' : 'Bonjour allbusiness224, je souhaite louer un véhicule.')}" target="_blank" rel="noopener">${icone('whatsapp')} WhatsApp</a>`;
  });
  document.querySelectorAll('[data-icone]').forEach((el) => { el.innerHTML = icone(el.dataset.icone); });
  document.getElementById('visuel-chauffeur').innerHTML = '<img src="/assets/accueil/chauffeur.webp" alt="4x4 tout-terrain noir" width="800" height="451" loading="lazy">' + '<div class="centre petit texte-gris mt-1">Land Cruiser, Prado, Hilux : la flotte des longs trajets</div>';

  // Visuels d'illustration générés par IA (public/assets/accueil/), un par catégorie.
  const PHOTOS_CATEGORIES = ['economique', 'berline', 'suv', 'pick-up', '4x4', 'minibus', 'prestige'];

  const r = lireRecherche();
  formulaireRecherche(document.getElementById('recherche'), r, (n) => { location.href = urlRecherche('vehicules.html', n); });

  try {
    const { categories, agences, une } = await Store.referentiel();
    document.getElementById('chiffre-agences').textContent = agences.length;
    document.getElementById('chiffre-vehicules').textContent = categories.reduce((s, c) => s + c.nbVehicules, 0);
    const pastille = document.getElementById('pastille-prix');
    if (une) {
      // Véhicule choisi dans l'administration (Flotte › « À la une ») : sa photo, son nom et son prix
      const nom = `${une.marque} ${une.modele}`;
      const lien = document.getElementById('heros-lien');
      lien.href = urlRecherche('vehicule.html', r, { id: une.id });
      lien.setAttribute('aria-label', `${nom} : voir le véhicule`);
      document.getElementById('pastille-libelle').textContent = nom;
      pastille.querySelector('b').textContent = gnf(une.prixJour);
      pastille.hidden = false;
      if (une.photo) {
        // L'image ne change qu'une fois la nouvelle photo chargée, pour éviter un cadre vide
        const img = document.getElementById('heros-image'), nouvelle = new Image();
        nouvelle.onload = () => { img.src = nouvelle.src; img.alt = nom; img.removeAttribute('width'); img.removeAttribute('height'); };
        nouvelle.src = une.photo;
      }
    } else {
      const pick = categories.find((c) => c.id === 'pick-up');
      if (pick?.prixDepuis) { pastille.querySelector('b').textContent = gnf(pick.prixDepuis); pastille.hidden = false; }
    }
    document.getElementById('categories').innerHTML = categories.filter((c) => c.nbVehicules > 0).map((c) => `
      <a class="carte-categorie" href="${urlRecherche('vehicules.html', { ...r, chauffeur: r.chauffeur || c.id === 'minibus' }, { categorie: c.id })}">
        <div class="illus">${PHOTOS_CATEGORIES.includes(c.id) ? `<img src="/assets/accueil/${c.id}.webp" alt="" loading="lazy">` : illustration(c.id, 'blanc')}</div>
        <h3>${echapper(c.nom)}</h3>
        <p>${echapper(c.description)}</p>
        <div class="depuis"><span>dès <b>${gnf(c.prixDepuis)}</b> / jour</span>${icone('fleche')}</div>
      </a>`).join('') || '<p class="vide">La flotte sera bientôt en ligne. Appelez-nous pour réserver.</p>';
  } catch (e) { UI.notifier(e.message, 'erreur'); }
})();
