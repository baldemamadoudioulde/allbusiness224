/* Détail d'une réservation (client connecté, ou suivi par référence + téléphone). */
(async function () {
  const { icone, echapper, gnf, nombre, param, visuelVehicule, dateHeure, dateLongue, badgeStatut, badgePaiement, MODES, afficherErreurs, occupe, notifier, modale, telLien, waLien } = UI;
  const session = await UI.habiller('');
  const zone = document.getElementById('detail');
  const refResa = (param('ref') || '').toUpperCase();
  let donnees;
  try {
    if (session) donnees = await Store.reservation(refResa);
    else if (param('tel')) donnees = { ...(await Store.suivi(refResa, param('tel'))), lectureSeule: true };
    else { location.replace(`connexion.html?retour=${encodeURIComponent('reservation.html?ref=' + refResa)}`); return; }
  } catch (e) {
    zone.innerHTML = `<div class="vide">${icone('attention')}<p>${echapper(e.message)}</p><a class="btn btn-bleu" href="${session ? 'compte.html' : 'suivi.html'}">Retour</a></div>`;
    return;
  }
  const r = donnees.reservation;
  const c = UI.contact(), p = c.paiement || {};
  document.getElementById('titre').textContent = param('nouvelle') ? 'Merci, votre réservation est enregistrée !' : `Réservation ${r.reference}`;
  document.getElementById('sous-titre').innerHTML = `${badgeStatut(r.statut)} ${badgePaiement(r.paiementStatut)}`;
  const etapes = [['en_attente', 'Enregistrée'], ['confirmee', 'Confirmée'], ['en_cours', 'Véhicule remis'], ['terminee', 'Terminée']];
  const rang = etapes.findIndex(([s]) => s === r.statut);
  const mobile = ['orange_money', 'mtn_momo', 'virement'].includes(r.modePaiement);
  const doitPayer = !donnees.lectureSeule && ['non_paye'].includes(r.paiementStatut) && !['annulee', 'terminee'].includes(r.statut);
  const numeroMarchand = { orange_money: p.orangeMoney, mtn_momo: p.mtnMomo, virement: p.banque }[r.modePaiement];

  zone.innerHTML = `<div class="tunnel" style="padding:0">
    <div>
      ${param('nouvelle') ? `<div class="encadre succes mb-1">${icone('check')}<span>Un SMS récapitulatif vous a été envoyé. Notre équipe vérifie la disponibilité et vous confirme la réservation très rapidement.</span></div>` : ''}
      ${!donnees.lectureSeule && ['en_attente', 'confirmee', 'en_cours'].includes(r.statut) ? '<div id="zone-push" class="mb-1"></div>' : ''}
      <section class="bloc-tunnel">
        <div class="flex entre"><div><span class="petit texte-gris">Votre référence</span><br><span class="reference-grande">${echapper(r.reference)}</span></div>
          <div class="flex actions-resa"><button class="btn btn-contour btn-petit" type="button" id="imprimer">${icone('imprimer')} Imprimer</button></div></div>
        ${r.statut === 'annulee' ? `<div class="encadre erreur mt-1">${icone('attention')}<span>Réservation annulée ${r.annuleePar === 'client' ? 'à votre demande' : 'par l’agence'}${r.motifAnnulation ? ` : ${echapper(r.motifAnnulation)}` : ''}.</span></div>`
          : `<ol class="ligne-temps">${etapes.map(([s, lib], i) => `<li class="${i < rang || r.statut === 'terminee' ? 'fait' : i === rang ? 'actif' : ''}"><span>${i < rang || r.statut === 'terminee' ? icone('check') : ''}</span>${lib}</li>`).join('')}</ol>`}
      </section>
      ${doitPayer && mobile ? `<section class="bloc-tunnel actions-resa">
        <h2>${icone('mobile')} Régler par ${MODES[r.modePaiement]}</h2>
        <p>${numeroMarchand ? `Envoyez <b>${gnf(r.montantTotal)}</b> ${r.modePaiement === 'virement' ? `par virement : ${echapper(numeroMarchand)}` : `au numéro marchand <b>${echapper(numeroMarchand)}</b>`}, puis indiquez la référence de la transaction.` : 'Notre équipe vous communique les coordonnées de paiement par SMS. Indiquez ensuite la référence de la transaction.'}</p>
        <form id="form-paiement" class="flex" novalidate style="align-items:flex-start">
          <div class="champ" style="flex:1;min-width:220px;margin:0"><label for="p-ref" class="visuellement-cache">Référence</label><input id="p-ref" class="saisie" name="reference" placeholder="Référence de la transaction"></div>
          <button class="btn btn-bleu" type="submit">Envoyer la référence</button>
        </form></section>` : ''}
      ${r.paiementStatut === 'a_verifier' ? `<div class="encadre or mb-1">${icone('horloge')}<span>Paiement ${MODES[r.modePaiement]} signalé${r.paiementReference ? ` (réf. ${echapper(r.paiementReference)})` : ''} : notre équipe le vérifie.</span></div>` : ''}
      <section class="bloc-tunnel">
        <h2>${icone('calendrier')} Votre location</h2>
        <dl class="tableau-def">
          <dt>Départ</dt><dd>${dateLongue(r.debut)} à ${UI.heure(r.debut)}<br><span class="texte-gris">${echapper(r.agenceDepart.nom)} — ${echapper(r.agenceDepart.adresse || '')}</span></dd>
          <dt>Retour</dt><dd>${dateLongue(r.fin)} à ${UI.heure(r.fin)}<br><span class="texte-gris">${echapper(r.agenceRetour.nom)} — ${echapper(r.agenceRetour.adresse || '')}</span></dd>
          <dt>Durée</dt><dd>${r.jours} jour${r.jours > 1 ? 's' : ''}</dd>
          <dt>Destination</dt><dd>${r.zone === 'interieur' ? 'Intérieur du pays' : 'Conakry et environs'}</dd>
          <dt>Formule</dt><dd>${r.avecChauffeur ? 'Avec chauffeur' : 'Vous conduisez'}</dd>
          ${r.adresseLivraison ? `<dt>Livraison</dt><dd>${echapper(r.adresseLivraison)}</dd>` : ''}
          ${r.conducteur ? `<dt>${r.avecChauffeur ? 'Contact' : 'Conducteur'}</dt><dd>${echapper(r.conducteur.nom)} · ${echapper(r.conducteur.telephone)}${r.conducteur.permisNumero ? `<br><span class="texte-gris">Permis ${echapper(r.conducteur.permisNumero)}</span>` : ''}</dd>` : ''}
          <dt>Paiement</dt><dd>${MODES[r.modePaiement]}</dd>
          ${r.vehicule.immatriculation ? `<dt>Immatriculation</dt><dd>${echapper(r.vehicule.immatriculation)}</dd>` : ''}
          ${r.kmDepart != null ? `<dt>Compteur</dt><dd>Départ ${nombre(r.kmDepart)} km${r.kmRetour != null ? ` · retour ${nombre(r.kmRetour)} km` : ''}</dd>` : ''}
        </dl>
      </section>
      <section class="bloc-tunnel">
        <h2>${icone('info')} À apporter le jour du départ</h2>
        <ul class="liste-coches mb-0">
          <li>${icone('check')} Votre pièce d'identité (carte nationale ou passeport)</li>
          ${r.avecChauffeur ? '' : `<li>${icone('check')} Votre permis de conduire original</li>`}
          ${r.caution ? `<li>${icone('check')} La caution de ${gnf(r.caution)} (rendue au retour)</li>` : ''}
          <li>${icone('check')} Cette référence : <b>${echapper(r.reference)}</b></li>
        </ul>
      </section>
      ${donnees.annulable ? `<div class="actions-resa"><button class="btn btn-danger" type="button" id="annuler">Annuler la réservation</button>
        <span class="petit texte-gris">&nbsp;Gratuit jusqu'à ${donnees.annulationHeures} h avant le départ.</span></div>` : ''}
    </div>
    <aside><div class="panneau panneau-collant">
      <div class="recap-vehicule"><div class="mini">${visuelVehicule({ ...r.vehicule, categorie: { id: r.vehicule.categorieId } })}</div><div><h3>${echapper(r.vehicule.marque)} ${echapper(r.vehicule.modele)}</h3><span class="petit texte-gris">${echapper(r.vehicule.categorie)}</span></div></div>
      <ul class="lignes-prix">${r.detailPrix.map((l) => `<li class="${l.montant < 0 ? 'remise' : ''}"><span>${echapper(l.libelle)}</span><span>${gnf(l.montant)}</span></li>`).join('')}
        ${r.fraisSupplementaires ? `<li><span>Frais au retour</span><span>${gnf(r.fraisSupplementaires)}</span></li>` : ''}</ul>
      <div class="total-prix"><span>Total TTC</span><b>${gnf(r.montantTotal + r.fraisSupplementaires)}</b></div>
      <p class="note-prix">${r.caution ? `Caution : ${gnf(r.caution)}, non encaissée.` : 'Aucune caution.'}</p>
      <div class="flex mt-1 actions-resa">
        ${c.telephone ? `<a class="btn btn-contour btn-petit" href="${telLien(c.telephone)}">${icone('telephone')} Appeler</a>` : ''}
        ${c.whatsapp ? `<a class="btn btn-contour btn-petit" href="${waLien(c.whatsapp, `Bonjour, à propos de ma réservation ${r.reference}`)}" target="_blank" rel="noopener">${icone('whatsapp')} WhatsApp</a>` : ''}
      </div>
    </div></aside>
  </div>`;
  UI.push.carte(document.getElementById('zone-push'), { invitation: true });

  document.getElementById('imprimer').addEventListener('click', () => print());
  document.getElementById('form-paiement')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    occupe(f.querySelector('button'), async () => {
      try { await Store.signalerPaiement(r.reference, r.modePaiement, f.reference.value.trim()); notifier('Merci ! Votre paiement va être vérifié.', 'succes'); setTimeout(() => location.reload(), 900); }
      catch (err) { afficherErreurs(f, err); }
    });
  });
  document.getElementById('annuler')?.addEventListener('click', () => {
    const d = modale(`<h2>Annuler la réservation ${echapper(r.reference)} ?</h2><form novalidate id="f-annul">
      <div class="champ"><label for="motif">Raison de l'annulation</label><select id="motif" class="saisie" name="motif"><option>Changement de programme</option><option>J'ai trouvé une autre solution</option><option>Voyage annulé</option><option>Erreur de réservation</option><option>Autre raison</option></select></div>
      <div class="actions"><button type="button" class="btn btn-contour" data-fermer>Garder ma réservation</button><button class="btn btn-principal" type="submit">Confirmer l'annulation</button></div></form>`);
    d.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      occupe(e.submitter, async () => {
        try { await Store.annuler(r.reference, e.target.motif.value); d.close(); notifier('Réservation annulée.', 'succes'); setTimeout(() => location.reload(), 800); }
        catch (err) { notifier(err.message, 'erreur'); }
      });
    });
  });
})();
