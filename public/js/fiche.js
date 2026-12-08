/* Fiche véhicule : caractéristiques et configuration de la location avec devis en direct. */
(async function () {
  const { icone, echapper, gnf, nombre, param, visuelVehicule, kmLib, transmission, carburantLib, urlRecherche, lireRecherche, optionsAgences, optionsHeures, notifier } = UI;
  UI.habiller('vehicules.html');
  const conteneur = document.getElementById('fiche');
  const r = lireRecherche();
  document.getElementById('lien-retour').href = urlRecherche('vehicules.html', r);
  let donnees, ref;
  try { [donnees, ref] = await Promise.all([Store.vehicule(param('id')), Store.referentiel()]); }
  catch (e) { conteneur.innerHTML = `<div class="vide mt-2">${icone('voiture')}<p>${echapper(e.message)}</p><a class="btn btn-bleu" href="vehicules.html">Voir tous les véhicules</a></div>`; return; }
  const v = donnees.vehicule, t = ref.tarifs;
  document.title = `${v.marque} ${v.modele} à louer — allbusiness224`;
  document.getElementById('fil-nom').textContent = `${v.marque} ${v.modele}`;
  const opts = new Set((param('options') || '').split(',').filter(Boolean));
  const OPTIONS = [
    ['protection', 'Protection totale', 'Rachat de franchise : rien à payer en cas de dommage couvert', t.protectionJour, true],
    ['gps', 'GPS', 'Navigation hors ligne, cartes de Guinée', t.gpsJour, true],
    ['siege_enfant', 'Siège enfant', 'Homologué, de 9 mois à 4 ans', t.siegeEnfantJour, true],
    ['conducteur_additionnel', 'Conducteur additionnel', 'Un second conducteur autorisé', t.conducteurAdditionnelJour, true],
    ['livraison', 'Livraison à votre adresse', 'Véhicule livré et repris à Conakry (domicile, hôtel, bureau)', t.livraison, false],
  ];
  const [dj, dh] = r.debut.split('T'), [fj, fh] = r.fin.split('T');
  const specs = [
    ['places', `${v.places} places`, 'Passagers'], ['boite', transmission(v.transmission), 'Boîte'], ['valise', `${v.bagages}`, 'Bagages'],
    ['carburant', carburantLib(v.carburant), 'Carburant'], ['porte', `${v.portes} portes`, 'Portes'], ['flocon', v.climatisation ? 'Oui' : 'Non', 'Climatisation'],
    ['quatre', v.quatreRoues ? 'Oui' : 'Non', '4 roues motrices'], ['route', v.kmInclusJour ? `${nombre(v.kmInclusJour)} km/j` : 'Illimité', 'Kilométrage'],
  ];
  conteneur.innerHTML = `<div class="fiche">
    <div>
      <div class="fiche-visuel">${visuelVehicule(v)}<span class="etiquette-coin badge gris">${echapper(v.categorie.nom)}</span></div>
      <h1 class="fiche-titre">${echapper(v.marque)} ${echapper(v.modele)}</h1>
      <p class="texte-gris">ou similaire · ${v.annee} · ${echapper(v.couleur)} · Basé à ${echapper(v.agence.nom)}</p>
      ${v.enMaintenance ? `<div class="encadre attention">${icone('outil')} Ce véhicule est en entretien. Choisissez des dates plus lointaines ou un véhicule similaire.</div>` : ''}
      <div class="grille-specs">${specs.map(([i, b, s]) => `<div class="spec">${icone(i)}<b>${echapper(b)}</b><span>${s}</span></div>`).join('')}</div>
      <h2 style="font-size:1.3rem">Présentation</h2>
      <p>${echapper(v.description)}</p>
      ${v.equipements.length ? `<h3>Équipements</h3><ul class="liste-coches" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${v.equipements.map((e) => `<li>${icone('check')} ${echapper(e)}</li>`).join('')}</ul>` : ''}
      <h2 style="font-size:1.3rem" class="mt-2">Conditions de location</h2>
      <dl class="tableau-def">
        <dt>Conducteur</dt><dd>${v.categorie.ageMinimum} ans minimum, permis depuis ${v.categorie.permisAnnees} an${v.categorie.permisAnnees > 1 ? 's' : ''} (sauf avec chauffeur)</dd>
        <dt>Caution</dt><dd>${v.caution ? gnf(v.caution) + ' — rendue au retour du véhicule' : 'Aucune'} · aucune caution avec chauffeur</dd>
        <dt>Kilométrage</dt><dd>${kmLib(v)}${v.kmInclusJour ? ` · au-delà : ${gnf(v.prixKmSupp)} / km` : ''}</dd>
        <dt>Carburant</dt><dd>Rendre le véhicule avec le même niveau qu'au départ</dd>
        <dt>Annulation</dt><dd>Gratuite jusqu'à ${t.annulationHeures} h avant le départ</dd>
        <dt>Documents</dt><dd>Pièce d'identité${v.chauffeurObligatoire ? '' : ' et permis de conduire'}</dd>
      </dl>
    </div>
    <aside>
      <form class="panneau panneau-collant" id="config" novalidate>
        <div class="flex entre" style="align-items:baseline"><h3 class="mb-0">Votre location</h3><span class="texte-gris petit">dès <b style="color:var(--encre)">${gnf(v.prixJour)}</b>/jour</span></div>
        <div class="champ mt-1"><label for="c-agence">Départ</label><select id="c-agence" name="agence" class="saisie">${optionsAgences(ref.agences, r.agence)}</select></div>
        <div class="champ"><label for="c-retour">Retour</label><select id="c-retour" name="retour" class="saisie">${optionsAgences(ref.agences, r.retour || r.agence)}</select></div>
        <div class="double">
          <div class="champ"><label for="c-dj">Du</label><input id="c-dj" type="date" name="dj" class="saisie" value="${dj}" min="${UI.localIso(new Date())}"><select name="dh" class="saisie" aria-label="Heure de départ" style="margin-top:.3rem">${optionsHeures(dh)}</select></div>
          <div class="champ"><label for="c-fj">Au</label><input id="c-fj" type="date" name="fj" class="saisie" value="${fj}" min="${UI.localIso(new Date())}"><select name="fh" class="saisie" aria-label="Heure de retour" style="margin-top:.3rem">${optionsHeures(fh)}</select></div>
        </div>
        <div class="champ"><span class="etiquette-champ">Destination</span>
          <div class="choix-cartes">
            <label class="choix-carte"><input type="radio" name="zone" value="conakry" ${r.zone !== 'interieur' ? 'checked' : ''}><span><span class="titre-choix">Conakry et environs</span></span></label>
            <label class="choix-carte"><input type="radio" name="zone" value="interieur" ${r.zone === 'interieur' ? 'checked' : ''}><span><span class="titre-choix">Intérieur du pays</span><br><span class="detail-choix">+${t.interieurPct} %${t.interieurChauffeur ? ', avec chauffeur' : ''}</span></span></label>
          </div>
        </div>
        <label class="choix-carte mb-1" id="bloc-chauffeur"><input type="checkbox" name="chauffeur" ${r.chauffeur ? 'checked' : ''}><span><span class="titre-choix">Avec chauffeur</span><br><span class="detail-choix">Sans permis ni caution</span></span><span class="prix-choix">${gnf(t.chauffeurJour)}/j</span></label>
        <details open><summary style="cursor:pointer;font-weight:700;margin-bottom:.6rem">Options et protections</summary>
          <div class="choix-cartes">${OPTIONS.map(([id, titre, detail, prix, parJour]) => `<label class="choix-carte" data-option="${id}"><input type="checkbox" name="options" value="${id}" ${opts.has(id) ? 'checked' : ''}><span><span class="titre-choix">${titre}</span><br><span class="detail-choix">${detail}</span></span><span class="prix-choix">${gnf(prix)}${parJour ? '/j' : ''}</span></label>`).join('')}</div>
        </details>
        <div id="devis" class="mt-1"></div>
        <button class="btn btn-principal btn-large btn-bloc mt-1" type="submit" id="reserver">Réserver ${icone('fleche')}</button>
        <p class="note-prix centre">Aucun paiement maintenant si vous payez au comptoir.</p>
      </form>
    </aside>
  </div>
  ${donnees.similaires.length ? `<section class="section" style="padding-top:0"><h2 style="font-size:1.4rem">Véhicules similaires</h2><div class="grille-3">${donnees.similaires.map((s) => `
    <a class="carte-categorie" href="${urlRecherche('vehicule.html', r, { id: s.id })}"><div class="illus">${visuelVehicule(s)}</div><h3>${echapper(s.marque)} ${echapper(s.modele)}</h3><p>${s.places} places · ${transmission(s.transmission)} · ${echapper(s.agence.nom)}</p><div class="depuis"><span>dès <b>${gnf(s.prixJour)}</b> / jour</span>${icone('fleche')}</div></a>`).join('')}</div></section>` : ''}`;

  const form = document.getElementById('config');
  const etat = () => {
    const fd = new FormData(form);
    return {
      vehiculeId: v.id, agenceDepart: fd.get('agence'), agenceRetour: fd.get('retour'), debut: `${fd.get('dj')}T${fd.get('dh')}`, fin: `${fd.get('fj')}T${fd.get('fh')}`,
      zone: fd.get('zone'), avecChauffeur: form.chauffeur.checked, options: fd.getAll('options'),
    };
  };
  let dernier = null, jeton = 0;
  async function majDevis() {
    const d = etat(), n = ++jeton;
    const zone = document.getElementById('devis');
    const bouton = document.getElementById('reserver');
    zone.innerHTML = '<div class="texte-gris petit">Calcul du prix…</div>';
    try {
      const res = await Store.devis(d);
      if (n !== jeton) return;
      const dv = res.devis; dernier = { d, res };
      const chauffeurBloque = dv.chauffeurImpose;
      form.chauffeur.checked = dv.avecChauffeur; form.chauffeur.disabled = chauffeurBloque;
      document.getElementById('bloc-chauffeur').classList.toggle('desactive', chauffeurBloque);
      const add = form.querySelector('[data-option="conducteur_additionnel"]');
      add.classList.toggle('desactive', dv.avecChauffeur); add.querySelector('input').disabled = dv.avecChauffeur;
      zone.innerHTML = `<ul class="lignes-prix">${dv.lignes.map((l) => `<li class="${l.montant < 0 ? 'remise' : ''}"><span>${echapper(l.libelle)}</span><span>${gnf(l.montant)}</span></li>`).join('')}</ul>
        <div class="total-prix"><span>Total TTC</span><b>${gnf(dv.total)}</b></div>
        <p class="note-prix">${dv.caution ? `Caution de ${gnf(dv.caution)}, non encaissée, rendue au retour.` : 'Aucune caution.'} ${dv.kmInclus ? `${nombre(dv.kmInclus)} km inclus.` : 'Kilométrage illimité.'}</p>
        ${chauffeurBloque ? `<div class="encadre info petit">${icone('info')} ${v.chauffeurObligatoire ? 'Ce véhicule se loue uniquement avec chauffeur.' : 'Hors de Conakry, la location se fait avec chauffeur.'}</div>` : ''}
        ${res.disponible ? '' : `<div class="encadre erreur petit mt-1">${icone('attention')} Déjà réservé sur cette période. Changez les dates ou choisissez un véhicule similaire.</div>`}`;
      bouton.disabled = !res.disponible;
    } catch (e) {
      if (n !== jeton) return;
      dernier = null; bouton.disabled = true;
      zone.innerHTML = `<div class="encadre erreur petit">${icone('attention')} ${echapper(e.message)}</div>`;
    }
  }
  form.addEventListener('change', (e) => {
    if (e.target.name === 'dj' && form.fj.value <= form.dj.value) form.fj.value = UI.localIso(new Date(new Date(form.dj.value + 'T00:00:00Z').getTime() + 86400_000));
    majDevis();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!dernier) return notifier('Vérifiez les dates de votre location.', 'erreur');
    const d = etat();
    const n = { agence: d.agenceDepart, retour: d.agenceRetour, debut: d.debut, fin: d.fin, zone: d.zone, chauffeur: dernier.res.devis.avecChauffeur };
    location.href = urlRecherche('reserver.html', n, { id: v.id, options: dernier.res.devis.options.join(',') });
  });
  majDevis();
})();
