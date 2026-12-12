/* Espace client */
(async function () {
  const { icone, echapper, gnf, visuelVehicule, dateHeure, badgeStatut, badgePaiement, afficherErreurs, occupe, notifier } = UI;
  const s = await UI.habiller('');
  if (!s) { location.replace('connexion.html?retour=compte.html'); return; }
  if (s.role !== 'client') document.querySelector('.entete-page p').innerHTML = 'Compte du personnel · <a style="color:#fff;text-decoration:underline" href="admin.html">Ouvrir l’administration</a>';
  document.getElementById('bonjour').textContent = `Bonjour ${s.prenom}`;
  document.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-onglet]').forEach((x) => { x.setAttribute('aria-selected', String(x === b)); document.getElementById(x.dataset.onglet).classList.toggle('cache', x !== b); });
  }));

  const zone = document.getElementById('resas');
  const zonePush = document.createElement('div'); zonePush.className = 'mb-1';
  zone.before(zonePush); UI.push.carte(zonePush, { equipe: s.role !== 'client' });
  try {
    const rs = await Store.mesReservations();
    const aVenir = rs.filter((r) => ['en_attente', 'confirmee', 'en_cours'].includes(r.statut)), passees = rs.filter((r) => !aVenir.includes(r));
    const carte = (r) => `<a class="carte-resa" href="reservation.html?ref=${encodeURIComponent(r.reference)}">
      <div class="mini">${visuelVehicule({ ...r.vehicule, categorie: { id: r.vehicule.categorieId } })}</div>
      <div><h3>${echapper(r.vehicule.marque)} ${echapper(r.vehicule.modele)}</h3>
        <div class="meta">${dateHeure(r.debut)} → ${dateHeure(r.fin)} · ${echapper(r.agenceDepart.nom)}</div>
        <div class="badges mt-1" style="margin-top:.5rem">${badgeStatut(r.statut)} ${badgePaiement(r.paiementStatut)} <span class="badge gris">${echapper(r.reference)}</span></div></div>
      <div class="prix"><div class="montant" style="font-size:1.2rem">${gnf(r.montantTotal + r.fraisSupplementaires)}</div></div></a>`;
    zone.innerHTML = rs.length ? `
      ${aVenir.length ? `<h2 style="font-size:1.2rem">À venir et en cours</h2><div class="liste-reservations mb-1">${aVenir.map(carte).join('')}</div>` : ''}
      ${passees.length ? `<h2 style="font-size:1.2rem" class="mt-2">Historique</h2><div class="liste-reservations">${passees.map(carte).join('')}</div>` : ''}`
      : `<div class="vide">${icone('voiture')}<p><b>Vous n'avez pas encore de réservation.</b></p><a class="btn btn-principal" href="vehicules.html">Trouver un véhicule</a></div>`;
  } catch (e) { zone.innerHTML = `<div class="encadre erreur">${echapper(e.message)}</div>`; }

  const fp = document.getElementById('f-profil');
  fp.prenom.value = s.prenom; fp.nom.value = s.nom; fp.email.value = s.email || ''; fp.entreprise.value = s.entreprise || ''; fp.emailsActifs.checked = s.emailsActifs !== false;
  document.getElementById('p-tel').value = s.telephone;
  fp.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try { await Store.majProfil({ prenom: fp.prenom.value, nom: fp.nom.value, email: fp.email.value || null, entreprise: fp.entreprise.value || null, emailsActifs: fp.emailsActifs.checked }); notifier('Coordonnées enregistrées.', 'succes'); }
    catch (err) { afficherErreurs(fp, err); }
  }); });
  document.getElementById('deconnexion').addEventListener('click', async () => { await Store.deconnecter(); location.href = 'index.html'; });
  const fm = document.getElementById('f-mdp');
  fm.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try { await Store.changerMotDePasse(fm.actuel.value, fm.nouveau.value); fm.reset(); notifier('Mot de passe changé.', 'succes'); }
    catch (err) { afficherErreurs(fm, err); }
  }); });
})();
