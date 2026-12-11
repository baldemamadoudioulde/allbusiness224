/* Résultats de recherche : véhicules disponibles sur la période, avec le prix total calculé par le serveur. */
(async function () {
  const { icone, echapper, gnf, param, visuelVehicule, caracteristiques, kmLib, urlRecherche, lireRecherche, formulaireRecherche, dateHeure } = UI;
  UI.habiller('vehicules.html');
  let r = lireRecherche();
  const form = document.getElementById('form-filtres');
  const { agences, categories } = await Store.referentiel();

  const choisies = new Set((param('categorie') || '').split(',').filter(Boolean));
  document.getElementById('f-categories').innerHTML = categories.map((c) =>
    `<label class="case"><input type="checkbox" name="categorie" value="${echapper(c.id)}" ${choisies.has(c.id) ? 'checked' : ''}> ${echapper(c.nom)}</label>`).join('');
  ['transmission', 'places', 'prixMax', 'tri'].forEach((k) => {
    const v = param(k); if (!v) return;
    const el = k === 'tri' ? document.getElementById('tri') : form.elements[k];
    if (el instanceof RadioNodeList) el.value = v; else if (el) el.value = v;
  });
  if (param('quatreRoues')) form.quatreRoues.checked = true;

  function resume() {
    const a = agences.find((x) => x.id === r.agence), ar = agences.find((x) => x.id === (r.retour || r.agence));
    document.getElementById('resume').innerHTML = `
      <div class="bloc"><span>Départ</span><b>${echapper(a?.nom || '—')}</b><span>${dateHeure(r.debut + ':00Z')}</span></div>
      <span class="fleche">${icone('fleche')}</span>
      <div class="bloc"><span>Retour</span><b>${echapper(ar?.nom || '—')}</b><span>${dateHeure(r.fin + ':00Z')}</span></div>
      <div class="bloc"><span>Formule</span><b>${r.chauffeur ? 'Avec chauffeur' : 'Je conduis'}</b><span>${r.zone === 'interieur' ? 'Intérieur du pays' : 'Conakry et environs'}</span></div>
      <button class="btn btn-bleu btn-petit" type="button" id="modifier">${icone('crayon')} Modifier</button>`;
    document.getElementById('modifier').addEventListener('click', () => {
      const bloc = document.getElementById('recherche');
      bloc.classList.toggle('cache');
      if (!bloc.dataset.pret) { bloc.dataset.pret = '1'; formulaireRecherche(bloc, { ...r }, (n) => { r = n; bloc.classList.add('cache'); majUrl(); resume(); charger(); }); }
    });
  }

  function filtres() {
    const fd = new FormData(form);
    return {
      categorie: fd.getAll('categorie').join(','), transmission: fd.get('transmission') || '', places: fd.get('places') || '',
      prixMax: fd.get('prixMax') || '', quatreRoues: form.quatreRoues.checked ? '1' : '', tri: document.getElementById('tri').value,
    };
  }
  const majUrl = () => history.replaceState(null, '', urlRecherche('vehicules.html', r, { ...filtres(), tri: filtres().tri === 'recommande' ? '' : filtres().tri }));

  function carte(v) {
    const d = v.devis;
    const lien = urlRecherche('vehicule.html', r, { id: v.id });
    const badges = [
      v.vedette ? `<span class="badge or">${icone('etoile')} Coup de cœur</span>` : '',
      v.chauffeurObligatoire ? `<span class="badge bleu">${icone('chauffeur')} Avec chauffeur</span>` : '',
      `<span class="badge vert">${icone('route')} ${kmLib(v)}</span>`,
      d && d.caution === 0 ? `<span class="badge vert">${icone('bouclier')} Sans caution</span>` : '',
      d && d.remisePct ? `<span class="badge rouge">−${d.remisePct} % longue durée</span>` : '',
    ].join('');
    return `<article class="carte-vehicule ${v.disponible ? '' : 'indispo'}">
      <a class="visuel" href="${lien}" tabindex="-1" aria-hidden="true">${visuelVehicule(v)}<span class="etiquette-coin badge gris">${echapper(v.categorie.nom)}</span></a>
      <div class="infos">
        <h3><a href="${lien}">${echapper(v.marque)} ${echapper(v.modele)}</a></h3>
        <div class="ou-similaire">ou similaire · ${v.annee} · ${echapper(v.agence.nom)}</div>
        ${caracteristiques(v)}
        <div class="badges">${badges}</div>
      </div>
      <div class="prix">
        ${d ? `<div class="montant">${gnf(d.prixMoyenJour)} <small>/ jour</small></div>
               <div class="total">Total ${d.jours} jour${d.jours > 1 ? 's' : ''} : <b>${gnf(d.total)}</b></div>
               <div class="total">${d.avecChauffeur ? 'Chauffeur compris' : 'Caution ' + gnf(d.caution)}</div>`
            : `<div class="montant">${gnf(v.prixJour)} <small>/ jour</small></div>`}
        ${v.disponible ? `<a class="btn btn-principal" href="${lien}">Choisir ${icone('fleche')}</a>` : '<span class="badge rouge">Indisponible à ces dates</span>'}
      </div>
    </article>`;
  }

  let jeton = 0;
  async function charger() {
    const n = ++jeton;
    const liste = document.getElementById('liste');
    liste.innerHTML = '<div class="chargement">Recherche des véhicules disponibles…</div>';
    try {
      const vs = await Store.vehicules({ agence: r.agence, retour: r.retour, debut: r.debut, fin: r.fin, zone: r.zone, chauffeur: r.chauffeur ? '1' : '', ...filtres() });
      if (n !== jeton) return;
      const dispo = vs.filter((v) => v.disponible).length;
      const ville = agences.find((a) => a.id === r.agence)?.ville || '';
      document.getElementById('nb-resultats').textContent = `${dispo} véhicule${dispo > 1 ? 's' : ''} disponible${dispo > 1 ? 's' : ''}${ville ? ' à ' + ville : ''}`;
      document.getElementById('sous-titre').textContent = vs[0]?.devis ? `Prix total pour ${vs[0].devis.jours} jour${vs[0].devis.jours > 1 ? 's' : ''}, toutes taxes comprises.` : '';
      liste.innerHTML = vs.length ? vs.map(carte).join('')
        : `<div class="vide">${icone('voiture')}<p><b>Aucun véhicule ne correspond à ces critères.</b></p><p>Élargissez les filtres ou contactez-nous : nous trouverons une solution.</p><a class="btn btn-bleu" href="contact.html">Nous contacter</a></div>`;
    } catch (e) {
      liste.innerHTML = `<div class="encadre erreur">${icone('attention')} ${echapper(e.message)}</div>`;
    }
  }

  // Le titre propre à une catégorie (rendu par le serveur) redevient général dès que les filtres changent
  const titreGeneral = () => { document.querySelector('.entete-page h1').textContent = 'Véhicules disponibles'; };
  form.addEventListener('change', () => { titreGeneral(); majUrl(); charger(); });
  form.addEventListener('reset', () => setTimeout(() => { titreGeneral(); majUrl(); charger(); }));
  document.getElementById('tri').addEventListener('change', () => { majUrl(); charger(); });
  const panneau = document.getElementById('filtres');
  document.getElementById('ouvrir-filtres').addEventListener('click', () => panneau.classList.add('ouvert'));
  document.querySelectorAll('[data-fermer-filtres]').forEach((b) => b.addEventListener('click', () => panneau.classList.remove('ouvert')));
  resume();
  charger();
})();
