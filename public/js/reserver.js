/* Tunnel de réservation : compte, conducteur, paiement, puis envoi. */
(async function () {
  const { icone, echapper, gnf, nombre, param, visuelVehicule, dateHeure, urlRecherche, lireRecherche, afficherErreurs, occupe, notifier, MODES } = UI;
  const session = await UI.habiller('vehicules.html');
  const zone = document.getElementById('tunnel');
  const r = lireRecherche();
  const d = {
    vehiculeId: Number(param('id')), agenceDepart: r.agence, agenceRetour: r.retour || r.agence, debut: r.debut, fin: r.fin,
    zone: r.zone, avecChauffeur: r.chauffeur, options: (param('options') || '').split(',').filter(Boolean),
  };
  let v, res, ref, contact;
  try {
    [{ vehicule: v }, res, ref, contact] = await Promise.all([Store.vehicule(d.vehiculeId), Store.devis(d), Store.referentiel(), Store.contact()]);
  } catch (e) {
    zone.innerHTML = `<div class="vide mt-2">${icone('attention')}<p>${echapper(e.message)}</p><a class="btn btn-bleu" href="${urlRecherche('vehicules.html', r)}">Revenir aux véhicules</a></div>`;
    return;
  }
  const dv = res.devis;
  const agD = ref.agences.find((a) => a.id === d.agenceDepart), agR = ref.agences.find((a) => a.id === d.agenceRetour);
  const p = contact.paiement || {};
  const instructions = {
    agence: `Vous réglez au retrait du véhicule, en espèces ou par carte, à l'agence ${echapper(agD.nom)}.`,
    orange_money: p.orangeMoney ? `Envoyez <b>${gnf(dv.total)}</b> au numéro marchand Orange Money <b>${echapper(p.orangeMoney)}</b>, puis indiquez la référence de la transaction reçue par SMS.` : 'Notre équipe vous communiquera le numéro marchand Orange Money par SMS. Vous pourrez saisir la référence ensuite depuis votre espace client.',
    mtn_momo: p.mtnMomo ? `Envoyez <b>${gnf(dv.total)}</b> au numéro marchand MTN MoMo <b>${echapper(p.mtnMomo)}</b>, puis indiquez la référence de la transaction.` : 'Notre équipe vous communiquera le numéro marchand MTN MoMo par SMS. Vous pourrez saisir la référence ensuite depuis votre espace client.',
    virement: p.banque ? `Virement de <b>${gnf(dv.total)}</b> sur le compte : ${echapper(p.banque)}. Indiquez la référence du virement.` : 'Nos coordonnées bancaires vous seront envoyées avec la confirmation. Adapté aux entreprises et organisations.',
  };
  const s = Store.session();
  let n = 0;
  const num = () => `<span class="num">${++n}</span>`;
  zone.innerHTML = `<form class="tunnel" id="form" novalidate>
    <div>
      ${s ? `<div class="encadre info mb-1">${icone('utilisateur')} Connecté en tant que <b>&nbsp;${echapper(s.prenom)} ${echapper(s.nom)}</b>. La réservation sera visible dans votre espace client.</div>` : `
      <section class="bloc-tunnel">
        <h2>${num()} Vos coordonnées</h2>
        <div class="onglets" role="tablist"><button type="button" role="tab" aria-selected="true" data-mode="nouveau">Nouveau client</button><button type="button" role="tab" aria-selected="false" data-mode="client">J'ai déjà un compte</button></div>
        <div id="bloc-nouveau">
          <div class="double"><div class="champ"><label for="u-prenom">Prénom</label><input id="u-prenom" class="saisie" name="prenom" autocomplete="given-name"></div>
          <div class="champ"><label for="u-nom">Nom</label><input id="u-nom" class="saisie" name="nom" autocomplete="family-name"></div></div>
          <div class="double"><div class="champ"><label for="u-tel">Téléphone mobile</label><input id="u-tel" class="saisie" name="telephone" type="tel" inputmode="tel" placeholder="622 08 73 73 · +33 6 12 34 56 78" autocomplete="tel"><span class="aide">La confirmation est envoyée par SMS.</span></div>
          <div class="champ"><label for="u-email">E-mail (facultatif)</label><input id="u-email" class="saisie" name="email" type="email" autocomplete="email"></div></div>
          <div class="double"><div class="champ"><label for="u-mdp">Mot de passe</label><input id="u-mdp" class="saisie" name="motDePasse" type="password" autocomplete="new-password"><span class="aide">8 caractères dont un chiffre, pour suivre votre réservation.</span></div>
          <div class="champ"><label for="u-entreprise">Entreprise (facultatif)</label><input id="u-entreprise" class="saisie" name="entreprise" autocomplete="organization"></div></div>
        </div>
        <div id="bloc-client" class="cache">
          <div class="double"><div class="champ"><label for="c-id">Téléphone ou e-mail</label><input id="c-id" class="saisie" name="identifiant" autocomplete="username"></div>
          <div class="champ"><label for="c-mdp">Mot de passe</label><input id="c-mdp" class="saisie" name="motDePasseClient" type="password" autocomplete="current-password"><a class="petit" href="connexion.html?vue=oubli">Mot de passe oublié ?</a></div></div>
        </div>
      </section>`}
      <section class="bloc-tunnel">
        <h2>${num()} ${dv.avecChauffeur ? 'Personne à contacter' : 'Conducteur principal'}</h2>
        ${dv.avecChauffeur ? `<div class="encadre succes mb-1">${icone('chauffeur')} Location avec chauffeur : ni permis ni caution à fournir.</div>` : ''}
        <div class="double">
          <div class="champ"><label for="d-nom">Nom complet</label><input id="d-nom" class="saisie" name="conducteurNom" data-champ="conducteur.nom" value="${s ? echapper(`${s.prenom} ${s.nom}`) : ''}" autocomplete="name"></div>
          <div class="champ"><label for="d-tel">Téléphone</label><input id="d-tel" class="saisie" name="conducteurTelephone" data-champ="conducteur.telephone" type="tel" value="${s ? echapper(s.telephone.replace('+224', '')) : ''}"></div>
        </div>
        ${dv.avecChauffeur ? '' : `
        <div class="triple">
          <div class="champ"><label for="d-naiss">Date de naissance</label><input id="d-naiss" class="saisie" type="date" name="naissance" data-champ="conducteur.naissance" max="${UI.localIso(new Date())}"></div>
          <div class="champ"><label for="d-permis">N° de permis</label><input id="d-permis" class="saisie" name="permisNumero" data-champ="conducteur.permisNumero"></div>
          <div class="champ"><label for="d-pdate">Permis obtenu le</label><input id="d-pdate" class="saisie" type="date" name="permisDate" data-champ="conducteur.permisDate" max="${UI.localIso(new Date())}"></div>
        </div>
        <p class="petit texte-gris mb-0">${echapper(v.categorie.nom)} : ${v.categorie.ageMinimum} ans minimum et ${v.categorie.permisAnnees} an${v.categorie.permisAnnees > 1 ? 's' : ''} de permis. Le permis original est vérifié au comptoir.</p>`}
        ${dv.options.includes('livraison') ? `<div class="champ mt-1"><label for="d-adr">Adresse de livraison</label><input id="d-adr" class="saisie" name="adresseLivraison" placeholder="Quartier, rue, repère (ex. Hôtel Noom, Kaloum)"></div>` : ''}
      </section>
      <section class="bloc-tunnel">
        <h2>${num()} Paiement</h2>
        <div class="choix-cartes" id="modes">
          ${Object.entries(MODES).map(([id, lib], i) => `<label class="choix-carte"><input type="radio" name="modePaiement" value="${id}" ${i === 0 ? 'checked' : ''}><span><span class="titre-choix">${lib}</span><br><span class="detail-choix">${{ agence: 'Payez au retrait du véhicule', orange_money: 'Paiement mobile sécurisé', mtn_momo: 'Paiement mobile sécurisé', virement: 'Entreprises et organisations' }[id]}</span></span>${id === 'orange_money' ? '<span class="moyen om prix-choix" style="padding:.3rem .5rem;border-radius:6px;font-size:.7rem">OM</span>' : id === 'mtn_momo' ? '<span class="moyen mtn prix-choix" style="padding:.3rem .5rem;border-radius:6px;font-size:.7rem">MoMo</span>' : ''}</label>`).join('')}
        </div>
        <div class="encadre or mt-1" id="instructions"></div>
        <div class="champ mt-1 cache" id="bloc-ref"><label for="p-ref">Référence de la transaction (facultatif maintenant)</label><input id="p-ref" class="saisie" name="paiementReference" placeholder="ex. MP261208.1532.A12345"><span class="aide">Vous pourrez aussi la saisir plus tard depuis votre espace client.</span></div>
        <div class="champ mt-1"><label for="p-note">Message pour l'agence (facultatif)</label><textarea id="p-note" class="saisie" name="note" rows="2" placeholder="Numéro de vol, heure d'arrivée, demande particulière…"></textarea></div>
        <label class="case"><input type="checkbox" name="accepteConditions" data-champ="accepteConditions"> <span>J'accepte les <a href="conditions.html" target="_blank">conditions générales de location</a> et la <a href="confidentialite.html" target="_blank">politique de confidentialité</a>.</span></label>
      </section>
      <button class="btn btn-principal btn-large btn-bloc" type="submit" id="envoyer">Confirmer la réservation · ${gnf(dv.total)}</button>
    </div>
    <aside><div class="panneau panneau-collant">
      <div class="recap-vehicule"><div class="mini">${visuelVehicule(v)}</div><div><h3>${echapper(v.marque)} ${echapper(v.modele)}</h3><span class="petit texte-gris">${echapper(v.categorie.nom)} · ou similaire</span></div></div>
      <div class="recap-trajet">
        <div>${icone('lieu')}<span><b>Départ · ${dateHeure(d.debut + ':00Z')}</b>${echapper(agD.nom)}</span></div>
        <div>${icone('lieu')}<span><b>Retour · ${dateHeure(d.fin + ':00Z')}</b>${echapper(agR.nom)}</span></div>
        <div>${icone('route')}<span><b>${d.zone === 'interieur' ? 'Intérieur du pays' : 'Conakry et environs'}</b>${dv.avecChauffeur ? 'Avec chauffeur' : 'Vous conduisez'}</span></div>
      </div>
      <ul class="lignes-prix">${dv.lignes.map((l) => `<li class="${l.montant < 0 ? 'remise' : ''}"><span>${echapper(l.libelle)}</span><span>${gnf(l.montant)}</span></li>`).join('')}</ul>
      <div class="total-prix"><span>Total TTC</span><b>${gnf(dv.total)}</b></div>
      <p class="note-prix">${dv.caution ? `Caution : ${gnf(dv.caution)} (non encaissée).` : 'Aucune caution.'} ${dv.kmInclus ? nombre(dv.kmInclus) + ' km inclus.' : 'Kilométrage illimité.'} Annulation gratuite jusqu'à ${ref.tarifs.annulationHeures} h avant le départ.</p>
      <a class="btn btn-lien petit" href="${urlRecherche('vehicule.html', r, { id: v.id, options: dv.options.join(',') })}">${icone('flecheG')} Modifier les options</a>
      ${res.disponible ? '' : `<div class="encadre erreur mt-1">${icone('attention')} Ce véhicule n'est plus disponible sur ces dates.</div>`}
    </div></aside>
  </form>`;

  const form = document.getElementById('form');
  let modeCompte = 'nouveau';
  form.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    modeCompte = b.dataset.mode;
    form.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    document.getElementById('bloc-nouveau').classList.toggle('cache', modeCompte !== 'nouveau');
    document.getElementById('bloc-client').classList.toggle('cache', modeCompte !== 'client');
  }));
  const majMode = () => {
    const m = form.modePaiement.value;
    document.getElementById('instructions').innerHTML = `${icone('info')}<span>${instructions[m]}</span>`;
    document.getElementById('bloc-ref').classList.toggle('cache', m === 'agence');
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'modePaiement') majMode(); });
  majMode();
  // Le nom du conducteur suit celui du nouveau client tant qu'il n'a pas été modifié
  const synchro = () => { if (!form.conducteurNom.dataset.modifie) form.conducteurNom.value = `${form.prenom?.value || ''} ${form.nom?.value || ''}`.trim(); if (!form.conducteurTelephone.dataset.modifie && form.telephone) form.conducteurTelephone.value = form.telephone.value; };
  ['prenom', 'nom', 'telephone'].forEach((k) => form[k]?.addEventListener('input', synchro));
  ['conducteurNom', 'conducteurTelephone'].forEach((k) => form[k].addEventListener('input', () => { form[k].dataset.modifie = '1'; }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    occupe(document.getElementById('envoyer'), async () => {
      try {
        if (!Store.session()) {
          if (modeCompte === 'nouveau') await Store.inscrire({ prenom: form.prenom.value, nom: form.nom.value, telephone: form.telephone.value, email: form.email.value || null, entreprise: form.entreprise.value || null, motDePasse: form.motDePasse.value });
          else await Store.connecter(form.identifiant.value, form.motDePasseClient.value);
        }
        const { reference } = await Store.reserver({
          ...d, adresseLivraison: form.adresseLivraison?.value || null,
          conducteur: { nom: form.conducteurNom.value, telephone: form.conducteurTelephone.value, naissance: form.naissance?.value || null, permisNumero: form.permisNumero?.value || null, permisDate: form.permisDate?.value || null },
          modePaiement: form.modePaiement.value, paiementReference: form.modePaiement.value === 'agence' ? null : (form.paiementReference.value || null),
          note: form.note.value || null, accepteConditions: form.accepteConditions.checked,
        });
        location.href = `reservation.html?ref=${encodeURIComponent(reference)}&nouvelle=1`;
      } catch (err) {
        if (err.statut === 401 && !Store.session()) notifier(err.message, 'erreur');
        else afficherErreurs(form, err);
      }
    });
  });
})();
