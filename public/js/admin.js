/* Back-office : agents d'agence et administrateurs. */
(async function () {
  const { icone, echapper, gnf, nombre, dateHeure, dateSimple, badgeStatut, badgePaiement, MODES, notifier, occupe, afficherErreurs, visuelVehicule, transmission } = UI;
  const A = Store.admin;
  const moi = await Store.chargerSession();
  if (!moi || moi.role === 'client') { location.replace('connexion.html?retour=admin.html'); return; }
  const estAdmin = moi.role === 'admin';
  document.getElementById('moi').textContent = `${moi.prenom} ${moi.nom} · ${estAdmin ? 'Administrateur' : 'Agent'}`;
  document.getElementById('deconnexion').addEventListener('click', async (e) => { e.preventDefault(); await Store.deconnecter(); location.href = 'index.html'; });
  UI.brancherInstallation();
  const ref = await Store.referentiel();
  const contenu = document.getElementById('contenu');

  const RUBRIQUES = [
    ['tableau', 'Tableau de bord', 'tableau'], ['reservations', 'Réservations', 'liste'], ['planning', 'Planning', 'calendrier'],
    ['flotte', 'Flotte', 'voiture'], ['clients', 'Clients', 'groupe'], ['demandes', 'Demandes', 'message'],
    ['factures', 'Factures', 'argent'], ['protocoles', 'Partenariats', 'entreprise'],
    ...(estAdmin ? [['agences', 'Agences', 'lieu'], ['personnel', 'Personnel', 'utilisateur'], ['parametres', 'Paramètres', 'reglages'], ['sms', 'SMS, e-mails, notifications', 'sms']] : []),
  ];
  const menu = document.getElementById('menu');
  menu.innerHTML = RUBRIQUES.map(([id, nom, ic]) => `<button type="button" data-rubrique="${id}">${icone(ic)} ${nom}<span class="compteur cache" data-compteur="${id}"></span></button>`).join('');
  menu.addEventListener('click', (e) => { const b = e.target.closest('[data-rubrique]'); if (b) location.hash = b.dataset.rubrique; });
  const compteur = (id, n) => { const c = menu.querySelector(`[data-compteur="${id}"]`); c.textContent = n; c.classList.toggle('cache', !n); };

  /* ---------- Panneau latéral ---------- */
  const panneau = document.getElementById('panneau'), voile = document.getElementById('voile');
  function ouvrirPanneau(titre, html) {
    document.getElementById('panneau-titre').textContent = titre;
    document.getElementById('panneau-corps').innerHTML = html;
    panneau.classList.remove('large');
    panneau.classList.add('ouvert'); voile.classList.add('visible');
    return document.getElementById('panneau-corps');
  }
  const fermerPanneau = () => { panneau.classList.remove('ouvert'); voile.classList.remove('visible'); };
  document.getElementById('fermer-panneau').addEventListener('click', fermerPanneau);
  voile.addEventListener('click', fermerPanneau);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerPanneau(); });

  const entete = (titre, actions = '') => `<div class="admin-entete"><h1>${titre}</h1><div class="flex">${actions}</div></div>`;
  const vide = (t) => `<div class="vide">${t}</div>`;
  const ligneResa = (r) => `<tr class="cliquable" data-resa="${r.id}">
    <td><b>${echapper(r.reference)}</b><br><span class="petit texte-gris">${dateSimple(r.createdAt)}</span></td>
    <td>${echapper(r.client?.prenom)} ${echapper(r.client?.nom)}<br><span class="petit texte-gris">${echapper(r.client?.telephone)}</span></td>
    <td>${echapper(r.vehicule.marque)} ${echapper(r.vehicule.modele)}<br><span class="petit texte-gris">${echapper(r.vehicule.immatriculation)}</span></td>
    <td>${dateHeure(r.debut)}<br><span class="petit texte-gris">→ ${dateHeure(r.fin)}</span></td>
    <td>${echapper(r.agenceDepart.nom)}${r.avecChauffeur ? '<br><span class="badge bleu">chauffeur</span>' : ''}</td>
    <td class="num">${gnf(r.montantTotal + r.fraisSupplementaires)}</td>
    <td>${badgeStatut(r.statut)}<br>${badgePaiement(r.paiementStatut)}</td></tr>`;
  const tableauResas = (rs) => rs.length ? `<div class="tableau-wrap"><table class="tableau"><thead><tr><th>Référence</th><th>Client</th><th>Véhicule</th><th>Période</th><th>Agence</th><th class="num">Montant</th><th>État</th></tr></thead><tbody>${rs.map(ligneResa).join('')}</tbody></table></div>` : vide('Aucune réservation.');
  contenu.addEventListener('click', (e) => { const tr = e.target.closest('[data-resa]'); if (tr) detailResa(tr.dataset.resa); });

  /* ---------- Tableau de bord ---------- */
  async function tableau() {
    const t = await A.tableau(), k = t.indicateurs;
    compteur('reservations', k.a_confirmer + k.paiements_a_verifier); compteur('demandes', k.demandes);
    const max = Math.max(1, ...t.chiffreAffaires.map((m) => Number(m.montant)));
    const moisLib = (m) => new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'short' });
    contenu.innerHTML = entete(`Bonjour ${echapper(moi.prenom)}`, `<span class="texte-gris">${UI.dateLongue(new Date())}</span>`) + `
      <div id="zone-push" class="mb-1"></div>
      <div class="kpis">
        <div class="kpi ${k.a_confirmer ? 'alerte' : ''}"><span>À confirmer</span><b>${k.a_confirmer}</b></div>
        <div class="kpi ${k.paiements_a_verifier ? 'alerte' : ''}"><span>Paiements à vérifier</span><b>${k.paiements_a_verifier}</b></div>
        <div class="kpi"><span>Locations en cours</span><b>${k.en_cours}</b></div>
        <div class="kpi"><span>Occupation (30 j)</span><b>${k.occupation_30j ?? 0} %</b></div>
        <div class="kpi"><span>Chiffre d'affaires du mois</span><b style="font-size:1.25rem">${gnf(k.ca_mois)}</b></div>
        <div class="kpi"><span>Flotte disponible</span><b>${k.flotte_disponible}<small class="petit texte-gris"> · ${k.flotte_maintenance} en entretien</small></b></div>
      </div>
      <div class="grille-2">
        <div class="carte-admin"><h2>Départs aujourd'hui et demain</h2>${t.departs.length ? tableauMini(t.departs, 'debut') : vide('Aucun départ prévu.')}</div>
        <div class="carte-admin"><h2>Retours aujourd'hui et demain</h2>${t.retours.length ? tableauMini(t.retours, 'fin') : vide('Aucun retour prévu.')}</div>
      </div>
      <div class="grille-2">
        <div class="carte-admin"><h2>Chiffre d'affaires (6 derniers mois)</h2><div class="barres">${t.chiffreAffaires.map((m) => `<div class="barre"><b>${Number(m.montant) ? nombre(Math.round(m.montant / 1e6)) + ' M' : ''}</b><i style="height:${Math.round(Number(m.montant) / max * 100)}%"></i>${moisLib(m.mois)}</div>`).join('')}</div><p class="petit texte-gris mb-0">En millions de GNF, locations confirmées, en cours ou terminées.</p></div>
        <div class="carte-admin"><h2>Échéances administratives (30 jours)</h2>${t.alertes.length ? `<table class="tableau"><tbody>${t.alertes.map((a) => `<tr><td><b>${echapper(a.vehicule)}</b><br><span class="petit texte-gris">${echapper(a.immatriculation)}</span></td><td>${a.assuranceFin ? `Assurance : ${dateSimple(a.assuranceFin)}` : ''}<br>${a.visiteTechniqueFin ? `Visite technique : ${dateSimple(a.visiteTechniqueFin)}` : ''}</td></tr>`).join('')}</tbody></table>` : vide('Tout est à jour.')}</div>
      </div>`;
    UI.push.carte(document.getElementById('zone-push'), { equipe: true, invitation: true });
  }
  const tableauMini = (rs, champ) => `<table class="tableau"><tbody>${rs.map((r) => `<tr class="cliquable" data-resa="${r.id}"><td>${UI.heure(r[champ])}<br><span class="petit texte-gris">${UI.dateCourte(r[champ])}</span></td><td><b>${echapper(r.vehicule.marque)} ${echapper(r.vehicule.modele)}</b><br><span class="petit texte-gris">${echapper(r.client.prenom)} ${echapper(r.client.nom)} · ${echapper(r.agenceDepart.nom)}</span></td><td>${badgeStatut(r.statut)}</td></tr>`).join('')}</tbody></table>`;

  /* ---------- Réservations ---------- */
  async function reservations() {
    const etat = { statut: sessionStorage.getItem('ab-statut') || '', q: '' };
    contenu.innerHTML = entete('Réservations') + `<div class="carte-admin"><div class="flex mb-1">
        <select class="saisie" id="f-statut" style="width:auto"><option value="">Toutes</option>${Object.entries(UI.STATUTS).map(([k, [l]]) => `<option value="${k}" ${etat.statut === k ? 'selected' : ''}>${l}</option>`).join('')}<option value="a_verifier" ${etat.statut === 'a_verifier' ? 'selected' : ''}>Paiement à vérifier</option></select>
        <input class="saisie" id="f-q" placeholder="Référence, nom, téléphone, immatriculation" style="flex:1;min-width:220px"></div><div id="liste-resas"><div class="chargement"></div></div></div>`;
    const charger = async () => { document.getElementById('liste-resas').innerHTML = tableauResas(await A.reservations(etat)); };
    document.getElementById('f-statut').addEventListener('change', (e) => { etat.statut = e.target.value; sessionStorage.setItem('ab-statut', etat.statut); charger(); });
    let m; document.getElementById('f-q').addEventListener('input', (e) => { clearTimeout(m); m = setTimeout(() => { etat.q = e.target.value; charger(); }, 300); });
    await charger();
  }

  async function detailResa(id) {
    const corps = ouvrirPanneau('Réservation', '<div class="chargement"></div>');
    const { reservation: r, journal, vehicule: vk } = await A.reservation(id);
    document.getElementById('panneau-titre').innerHTML = `${echapper(r.reference)} ${badgeStatut(r.statut)}`;
    const c = r.conducteur;
    corps.innerHTML = `
      <div class="recap-vehicule"><div class="mini">${visuelVehicule({ ...r.vehicule, categorie: { id: r.vehicule.categorieId } })}</div><div><h3>${echapper(r.vehicule.marque)} ${echapper(r.vehicule.modele)}</h3><span class="petit texte-gris">${echapper(r.vehicule.immatriculation)} · compteur ${nombre(vk.kilometrage)} km</span></div></div>
      <div id="actions-resa" class="flex mb-1"></div>
      <dl class="tableau-def">
        <dt>Client</dt><dd>${echapper(r.client.prenom)} ${echapper(r.client.nom)}${r.client.entreprise ? ` · ${echapper(r.client.entreprise)}` : ''}<br><a href="${UI.telLien(r.client.telephone)}">${echapper(r.client.telephone)}</a> <a href="${UI.waLien(r.client.telephone)}" target="_blank" rel="noopener">WhatsApp</a></dd>
        <dt>${r.avecChauffeur ? 'Contact' : 'Conducteur'}</dt><dd>${echapper(c.nom)} · ${echapper(c.telephone)}${c.permisNumero ? `<br>Permis ${echapper(c.permisNumero)} du ${dateSimple(c.permisDate)} · né(e) le ${dateSimple(c.naissance)}` : ''}</dd>
        <dt>Départ</dt><dd>${dateHeure(r.debut)} · ${echapper(r.agenceDepart.nom)}</dd>
        <dt>Retour</dt><dd>${dateHeure(r.fin)} · ${echapper(r.agenceRetour.nom)}</dd>
        <dt>Formule</dt><dd>${r.jours} j · ${r.zone === 'interieur' ? 'Intérieur du pays' : 'Conakry'} · ${r.avecChauffeur ? 'avec chauffeur' : 'sans chauffeur'}</dd>
        ${r.options.length ? `<dt>Options</dt><dd>${r.options.map((o) => ref.options[o] || o).join(', ')}</dd>` : ''}
        ${r.adresseLivraison ? `<dt>Livraison</dt><dd>${echapper(r.adresseLivraison)}</dd>` : ''}
        <dt>Paiement</dt><dd>${MODES[r.modePaiement]} ${badgePaiement(r.paiementStatut)}${r.paiementReference ? `<br>Réf. ${echapper(r.paiementReference)}` : ''}</dd>
        <dt>Caution</dt><dd>${r.caution ? gnf(r.caution) : 'Aucune'}</dd>
        ${r.kmDepart != null ? `<dt>Relevés</dt><dd>Départ ${nombre(r.kmDepart)} km (${r.carburantDepart}/8)${r.kmRetour != null ? ` · retour ${nombre(r.kmRetour)} km (${r.carburantRetour}/8)` : ''}</dd>` : ''}
        ${r.noteClient ? `<dt>Message du client</dt><dd>${echapper(r.noteClient)}</dd>` : ''}
        ${r.motifAnnulation ? `<dt>Annulation</dt><dd>${echapper(r.motifAnnulation)}</dd>` : ''}
      </dl>
      <h3 class="mt-2">Montant</h3>
      <ul class="lignes-prix">${r.detailPrix.map((l) => `<li><span>${echapper(l.libelle)}</span><span>${gnf(l.montant)}</span></li>`).join('')}${r.fraisSupplementaires ? `<li><span>Frais au retour</span><span>${gnf(r.fraisSupplementaires)}</span></li>` : ''}</ul>
      <div class="total-prix"><span>Total</span><b>${gnf(r.montantTotal + r.fraisSupplementaires)}</b></div>
      <h3 class="mt-2">Note interne</h3>
      <form id="f-note"><textarea class="saisie" name="note" rows="2">${echapper(r.noteInterne || '')}</textarea><button class="btn btn-contour btn-petit mt-1" type="submit">Enregistrer la note</button></form>
      <h3 class="mt-2">Historique</h3>
      <ul class="journal">${journal.map((j) => `<li><b>${echapper(j.action.replace('_', ' '))}</b> ${echapper(j.detail || '')}<small>${dateHeure(j.date)}${j.auteur ? ' · ' + echapper(j.auteur) : ''}</small></li>`).join('')}</ul>`;
    const actions = corps.querySelector('#actions-resa');
    const bouton = (lib, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-petit ${cls}`; b.innerHTML = lib; b.addEventListener('click', () => fn(b)); actions.append(b); };
    const executer = (fn, msg) => async (b) => occupe(b, async () => {
      try { await fn(); notifier(msg, 'succes'); await detailResa(id); rafraichir(); } catch (e) { notifier(e.message, 'erreur'); }
    });
    if (r.statut === 'en_attente') bouton(`${icone('check')} Confirmer`, 'btn-bleu', executer(() => A.confirmer(id), 'Réservation confirmée, client prévenu par SMS.'));
    if (r.paiementStatut !== 'paye' && r.statut !== 'annulee') bouton(`${icone('argent')} Paiement reçu`, 'btn-contour', async (b) => {
      const reference = r.modePaiement === 'agence' ? prompt('Numéro du reçu (facultatif) :', '') : r.paiementReference;
      if (reference === null) return;
      executer(() => A.paiement(id, { statut: 'paye', reference: reference || null }), 'Paiement enregistré.')(b);
    });
    if (r.paiementStatut === 'a_verifier') bouton('Paiement introuvable', 'btn-contour', executer(() => A.paiement(id, { statut: 'non_paye' }), 'Paiement marqué non reçu.'));
    if (r.statut === 'confirmee') bouton(`${icone('cle')} Remettre les clés`, 'btn-principal', () => formulaireReleve('remise', vk.kilometrage));
    if (r.statut === 'en_cours') bouton(`${icone('cle')} Enregistrer le retour`, 'btn-principal', () => formulaireReleve('retour', r.kmDepart));
    if (r.paiementStatut === 'paye' && r.statut === 'annulee') bouton('Remboursement effectué', 'btn-contour', executer(() => A.paiement(id, { statut: 'rembourse' }), 'Remboursement enregistré.'));
    if (['en_attente', 'confirmee'].includes(r.statut)) bouton('Annuler', 'btn-danger', async (b) => {
      const motif = prompt('Motif de l’annulation (envoyé au client par SMS) :');
      if (motif) executer(() => A.annuler(id, motif), 'Réservation annulée.')(b);
    });
    // Document dans la langue du client : objet et désignations traduits pour un client anglophone
    const preRemplir = () => {
      const en = r.client.langue === 'en', tr = (x) => (en ? enAnglais(x) : x);
      const dateEn = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'UTC' });
      return {
        langue: en ? 'en' : 'fr',
        client: { nom: `${r.client.prenom} ${r.client.nom}`, entreprise: r.client.entreprise || '', telephone: r.client.telephone, email: r.client.email || '' },
        reservationId: r.id,
        objet: en ? `${r.vehicule.marque} ${r.vehicule.modele} rental from ${dateEn(r.debut)} to ${dateEn(r.fin)} (booking ${r.reference})`
          : `Location ${r.vehicule.marque} ${r.vehicule.modele} du ${dateSimple(r.debut)} au ${dateSimple(r.fin)} (réservation ${r.reference})`,
        lignes: [...r.detailPrix.map((l) => ({ designation: tr(l.libelle), quantite: 1, unite: '', prixUnitaire: l.montant })),
          ...(r.fraisSupplementaires ? [{ designation: en ? 'Charges recorded on return' : 'Frais constatés au retour', quantite: 1, unite: '', prixUnitaire: r.fraisSupplementaires }] : [])],
      };
    };
    if (r.statut !== 'annulee') {
      bouton(`${icone('liste')} Pro forma`, 'btn-contour', () => formulaireFacture('proforma', preRemplir()));
      bouton(`${icone('liste')} Facture`, 'btn-contour', () => formulaireFacture('facture', preRemplir()));
    }
    corps.querySelector('#f-note').addEventListener('submit', async (e) => { e.preventDefault(); try { await A.note(id, e.target.note.value); notifier('Note enregistrée.', 'succes'); } catch (err) { notifier(err.message, 'erreur'); } });

    function formulaireReleve(type, kmMin) {
      const d = UI.modale(`<h2>${type === 'remise' ? 'Remise des clés' : 'Retour du véhicule'}</h2><form novalidate>
        <div class="double"><div class="champ"><label>Compteur (km)</label><input class="saisie" name="km" type="number" min="${kmMin}" value="${kmMin}"></div>
        <div class="champ"><label>Carburant (en huitièmes)</label><select class="saisie" name="carburant">${[8, 7, 6, 5, 4, 3, 2, 1, 0].map((n) => `<option value="${n}">${n}/8${n === 8 ? ' (plein)' : ''}</option>`).join('')}</select></div></div>
        ${type === 'retour' ? `<p class="petit texte-gris">Kilométrage inclus : ${vk.kmInclusJour ? nombre(vk.kmInclusJour * r.jours) + ' km, au-delà ' + gnf(vk.prixKmSupp) + '/km (calculé automatiquement)' : 'illimité'}.</p>
          <div class="champ"><label>Autres frais (carburant manquant, dommages, retard…) en GNF</label><input class="saisie" name="fraisAutres" type="number" min="0" value="0"></div>
          <div class="champ"><label>Observations</label><textarea class="saisie" name="note" rows="2"></textarea></div>` : ''}
        <div class="actions"><button type="button" class="btn btn-contour" data-fermer>Annuler</button><button class="btn btn-principal" type="submit">Valider</button></div></form>`);
      d.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        occupe(e.submitter, async () => {
          try {
            const res = type === 'remise' ? await A.remise(id, f) : await A.retour(id, { ...f, note: f.note || null });
            d.close(); notifier(type === 'remise' ? 'Véhicule remis au client.' : `Retour enregistré${res.frais ? ` · frais ${gnf(res.frais)}` : ''}.`, 'succes');
            await detailResa(id); rafraichir();
          } catch (err) { afficherErreurs(e.target, err); }
        });
      });
    }
  }

  /* ---------- Planning ---------- */
  let debutPlanning = null;
  async function planning() {
    const p = await A.planning(debutPlanning, 14);
    const jours = [...Array(p.jours)].map((_, i) => new Date(new Date(p.debut + 'T00:00:00Z').getTime() + i * 86400_000));
    const t0 = jours[0].getTime(), total = p.jours * 86400_000;
    const decaler = (n) => UI.localIso(new Date(t0 + n * 86400_000));
    contenu.innerHTML = entete('Planning de la flotte', `<button class="btn btn-contour btn-petit" data-dec="-7">${icone('flecheG')} Semaine précédente</button><button class="btn btn-contour btn-petit" data-dec="0">Aujourd'hui</button><button class="btn btn-contour btn-petit" data-dec="7">Semaine suivante ${icone('fleche')}</button>`) +
      `<div class="carte-admin planning"><table><thead><tr><th class="vehicule">Véhicule</th>${jours.map((j) => `<th class="${[0, 6].includes(j.getUTCDay()) ? 'we' : ''}">${j.toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'short' })}<br>${j.getUTCDate()}</th>`).join('')}</tr></thead><tbody>
      ${p.vehicules.map((v) => `<tr class="${v.statut}"><th class="vehicule">${echapper(v.marque)} ${echapper(v.modele)}<small>${echapper(v.immatriculation)} · ${echapper(v.agence.nom.replace('Conakry – ', ''))}${v.statut === 'maintenance' ? ' · en entretien' : ''}</small></th>
        <td colspan="${p.jours}" class="piste" style="position:relative;--j:calc(100% / ${p.jours})">${p.reservations.filter((r) => r.vehiculeId === v.id).map((r) => {
          const g = Math.max(0, (new Date(r.debut) - t0) / total), dr = Math.min(1, (new Date(r.fin) - t0) / total);
          return `<div class="bloc-resa ${r.statut}" data-resa="${r.id}" title="${echapper(r.reference)} · ${echapper(r.client)}" style="left:${g * 100}%;width:${Math.max(1.5, (dr - g) * 100)}%">${echapper(r.client)}</div>`;
        }).join('')}</td></tr>`).join('')}</tbody></table>
      <div class="legende"><span><i style="background:var(--orange)"></i>À confirmer</span><span><i style="background:var(--bleu)"></i>Confirmée</span><span><i style="background:var(--vert)"></i>En cours</span><span><i style="background:var(--gris-clair)"></i>Terminée</span></div></div>`;
    contenu.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => { debutPlanning = b.dataset.dec === '0' ? null : decaler(Number(b.dataset.dec)); planning(); }));
  }

  /* ---------- Flotte ---------- */
  async function flotte() {
    const vs = await A.vehicules();
    const bientot = (d) => d && new Date(d) < new Date(Date.now() + 30 * 86400_000);
    contenu.innerHTML = entete(`Flotte <span class="texte-gris" style="font-size:1rem">(${vs.filter((v) => v.statut !== 'retire').length} véhicules)</span>`, estAdmin ? `<button class="btn btn-principal btn-petit" id="ajouter">${icone('plus')} Ajouter un véhicule</button>` : '') +
      `<div class="carte-admin tableau-wrap"><table class="tableau"><thead><tr><th></th><th>Véhicule</th><th>Catégorie</th><th>Agence</th><th class="num">Prix / jour</th><th class="num">Compteur</th><th>Échéances</th><th>État</th></tr></thead><tbody>
      ${vs.map((v) => `<tr class="cliquable" data-vehicule="${v.id}"><td><div class="miniature-photo">${visuelVehicule(v)}</div></td>
        <td><b>${echapper(v.marque)} ${echapper(v.modele)}</b> ${v.vedette ? '<span class="badge or">vedette</span>' : ''} ${v.aLaUne ? '<span class="badge bleu">à la une</span>' : ''}<br><span class="petit texte-gris">${echapper(v.immatriculation)} · ${v.annee} · ${transmission(v.transmission)}</span></td>
        <td>${echapper(v.categorie.nom)}</td><td>${echapper(v.agence.nom)}</td><td class="num">${gnf(v.prixJour)}</td><td class="num">${nombre(v.kilometrage)} km</td>
        <td class="petit"><span class="${bientot(v.assuranceFin) ? 'erreur-champ' : ''}">Assur. ${dateSimple(v.assuranceFin)}</span><br><span class="${bientot(v.visiteTechniqueFin) ? 'erreur-champ' : ''}">Visite ${dateSimple(v.visiteTechniqueFin)}</span></td>
        <td><span class="badge ${{ disponible: 'vert', maintenance: 'orange', retire: 'gris' }[v.statut]}">${{ disponible: 'Disponible', maintenance: 'En entretien', retire: 'Retiré' }[v.statut]}</span></td></tr>`).join('')}
      </tbody></table></div>`;
    contenu.querySelectorAll('[data-vehicule]').forEach((tr) => tr.addEventListener('click', () => ficheVehicule(vs.find((v) => v.id === Number(tr.dataset.vehicule)))));
    document.getElementById('ajouter')?.addEventListener('click', () => ficheVehicule(null));
  }

  function ficheVehicule(v) {
    const val = (x, d = '') => echapper(x ?? d);
    const sel = (nom, options, choisie) => `<select class="saisie" name="${nom}">${options.map(([k, l]) => `<option value="${echapper(k)}" ${k === choisie ? 'selected' : ''}>${echapper(l)}</option>`).join('')}</select>`;
    const lectureSeule = !estAdmin;
    const corps = ouvrirPanneau(v ? `${v.marque} ${v.modele}` : 'Nouveau véhicule', `<form id="f-vehicule" novalidate>
      ${v ? `<div class="fiche-visuel" style="min-height:160px;padding:1rem;margin-bottom:1rem">${visuelVehicule(v)}</div>
        ${estAdmin ? `<div class="champ"><label>Photo (JPEG, PNG ou WebP, 4 Mo max., fond clair conseillé)</label><input type="file" accept="image/jpeg,image/png,image/webp" class="saisie" id="photo"></div>` : ''}` : ''}
      <fieldset ${lectureSeule ? 'disabled' : ''} style="border:0;padding:0;margin:0">
      <div class="double">
        <div class="champ"><label>Catégorie</label>${sel('categorieId', ref.categories.map((c) => [c.id, c.nom]), v?.categorie.id)}</div>
        <div class="champ"><label>Agence</label>${sel('agenceId', ref.agences.map((a) => [a.id, a.nom]), v?.agence.id)}</div>
        <div class="champ"><label>Marque</label><input class="saisie" name="marque" value="${val(v?.marque)}"></div>
        <div class="champ"><label>Modèle</label><input class="saisie" name="modele" value="${val(v?.modele)}"></div>
        <div class="champ"><label>Année</label><input class="saisie" type="number" name="annee" value="${val(v?.annee, new Date().getFullYear())}"></div>
        <div class="champ"><label>Immatriculation</label><input class="saisie" name="immatriculation" value="${val(v?.immatriculation)}"></div>
        <div class="champ"><label>Couleur</label><input class="saisie" name="couleur" value="${val(v?.couleur, 'Blanc')}" list="couleurs"><datalist id="couleurs"><option>Blanc</option><option>Noir</option><option>Gris</option><option>Argent</option><option>Bleu</option><option>Rouge</option><option>Beige</option></datalist></div>
        <div class="champ"><label>Boîte</label>${sel('transmission', [['automatique', 'Automatique'], ['manuelle', 'Manuelle']], v?.transmission)}</div>
        <div class="champ"><label>Carburant</label>${sel('carburant', [['diesel', 'Diesel'], ['essence', 'Essence'], ['hybride', 'Hybride'], ['electrique', 'Électrique']], v?.carburant)}</div>
        <div class="champ"><label>Places</label><input class="saisie" type="number" name="places" value="${val(v?.places, 5)}"></div>
        <div class="champ"><label>Portes</label><input class="saisie" type="number" name="portes" value="${val(v?.portes, 4)}"></div>
        <div class="champ"><label>Bagages</label><input class="saisie" type="number" name="bagages" value="${val(v?.bagages, 2)}"></div>
        <div class="champ"><label>Prix par jour (GNF)</label><input class="saisie" type="number" name="prixJour" step="1000" value="${val(v?.prixJour)}"></div>
        <div class="champ"><label>Caution (GNF)</label><input class="saisie" type="number" name="caution" step="1000" value="${val(v?.caution, 0)}"></div>
        <div class="champ"><label>Km inclus par jour (0 = illimité)</label><input class="saisie" type="number" name="kmInclusJour" value="${val(v?.kmInclusJour, 250)}"></div>
        <div class="champ"><label>Prix du km supplémentaire</label><input class="saisie" type="number" name="prixKmSupp" value="${val(v?.prixKmSupp, 2500)}"></div>
      </div>
      <div class="flex mb-1"><label class="case"><input type="checkbox" name="climatisation" ${!v || v.climatisation ? 'checked' : ''}> Climatisation</label><label class="case"><input type="checkbox" name="quatreRoues" ${v?.quatreRoues ? 'checked' : ''}> 4 roues motrices</label>
        <label class="case"><input type="checkbox" name="chauffeurObligatoire" ${v?.chauffeurObligatoire ? 'checked' : ''}> Chauffeur obligatoire</label><label class="case"><input type="checkbox" name="vedette" ${v?.vedette ? 'checked' : ''}> Mis en avant</label>
        <label class="case" title="Affiché en grand sur la page d'accueil, avec sa photo et son prix. Un seul véhicule à la fois."><input type="checkbox" name="aLaUne" ${v?.aLaUne ? 'checked' : ''}> À la une de l'accueil</label></div>
      <div class="champ"><label>Équipements (un par ligne)</label><textarea class="saisie" name="equipements" rows="3">${val(v?.equipements.join('\n'))}</textarea></div>
      <div class="champ"><label>Description</label><textarea class="saisie" name="description" rows="3">${val(v?.description)}</textarea></div>
      </fieldset>
      <div class="double">
        <div class="champ"><label>État</label>${sel('statut', [['disponible', 'Disponible'], ['maintenance', 'En entretien'], ['retire', 'Retiré de la flotte']], v?.statut)}</div>
        <div class="champ"><label>Compteur (km)</label><input class="saisie" type="number" name="kilometrage" value="${val(v?.kilometrage, 0)}"></div>
        <div class="champ"><label>Fin d'assurance</label><input class="saisie" type="date" name="assuranceFin" value="${val(v?.assuranceFin?.slice(0, 10))}"></div>
        <div class="champ"><label>Fin de visite technique</label><input class="saisie" type="date" name="visiteTechniqueFin" value="${val(v?.visiteTechniqueFin?.slice(0, 10))}"></div>
      </div>
      <button class="btn btn-principal btn-bloc" type="submit">Enregistrer</button></form>`);
    const f = corps.querySelector('form');
    corps.querySelector('#photo')?.addEventListener('change', async (e) => {
      const fichier = e.target.files[0]; if (!fichier) return;
      try { await A.photoVehicule(v.id, fichier); notifier('Photo enregistrée.', 'succes'); fermerPanneau(); flotte(); } catch (err) { notifier(err.message, 'erreur'); }
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const aLaUne = f.aLaUne.checked; delete d.aLaUne;
      const nombres = ['annee', 'places', 'portes', 'bagages', 'prixJour', 'caution', 'kmInclusJour', 'prixKmSupp', 'kilometrage'];
      const donnees = estAdmin ? {
        ...d, ...Object.fromEntries(nombres.map((k) => [k, Number(d[k])])),
        climatisation: f.climatisation.checked, quatreRoues: f.quatreRoues.checked, chauffeurObligatoire: f.chauffeurObligatoire.checked, vedette: f.vedette.checked,
        equipements: d.equipements.split('\n').map((x) => x.trim()).filter(Boolean), assuranceFin: d.assuranceFin || null, visiteTechniqueFin: d.visiteTechniqueFin || null,
      } : { statut: d.statut, kilometrage: Number(d.kilometrage), assuranceFin: d.assuranceFin || null, visiteTechniqueFin: d.visiteTechniqueFin || null };
      occupe(e.submitter, async () => {
        try {
          const id = v ? (await A.majVehicule(v.id, donnees), v.id) : (await A.creerVehicule(donnees)).id;
          if (estAdmin && aLaUne !== !!v?.aLaUne) await A.vehiculeUne(id, aLaUne);
          notifier(aLaUne && !v?.aLaUne ? 'Véhicule enregistré et mis à la une de l’accueil.' : 'Véhicule enregistré.', 'succes'); fermerPanneau(); flotte();
        }
        catch (err) { afficherErreurs(f, err); }
      });
    });
  }

  /* ---------- Clients ---------- */
  async function clients() {
    contenu.innerHTML = entete('Clients') + `<div class="carte-admin"><div class="flex mb-1"><input class="saisie" id="q" placeholder="Nom, téléphone, entreprise, e-mail" style="flex:1;min-width:220px">
      <select class="saisie" id="f-langue" aria-label="Langue" style="max-width:200px"><option value="">Toutes les langues</option><option value="fr">Français</option><option value="en">Anglais</option></select></div>
      <p class="petit texte-gris mt-0">La langue est celle du site utilisé par le client ; ses SMS (confirmation, annulation…) sont envoyés dans cette langue. Vous pouvez la changer à sa demande.</p>
      <div id="liste-clients"></div></div>`;
    const q = document.getElementById('q'), fLangue = document.getElementById('f-langue');
    const charger = async () => {
      const cs = await A.clients(q.value, fLangue.value);
      document.getElementById('liste-clients').innerHTML = cs.length ? `<div class="tableau-wrap"><table class="tableau"><thead><tr><th>Client</th><th>Contact</th><th>Entreprise</th><th>Langue</th><th class="num">Locations</th><th class="num">Total réglé</th><th>Dernière location</th><th></th></tr></thead><tbody>
        ${cs.map((c) => `<tr><td><b>${echapper(c.prenom)} ${echapper(c.nom)}</b><br><span class="petit texte-gris">depuis le ${dateSimple(c.creeLe)}</span></td><td>${echapper(c.telephone)}<br><span class="petit">${echapper(c.email || '')}</span></td><td>${echapper(c.entreprise || '—')}</td>
          <td><select class="saisie saisie-petite" data-langue="${c.id}" aria-label="Langue de ${echapper(c.prenom)} ${echapper(c.nom)}"><option value="fr" ${c.langue === 'fr' ? 'selected' : ''}>Français</option><option value="en" ${c.langue === 'en' ? 'selected' : ''}>Anglais</option></select></td>
          <td class="num">${c.nbLocations}</td><td class="num">${gnf(c.totalDepense)}</td><td>${c.derniereLocation ? dateSimple(c.derniereLocation) : '—'}</td>
          <td>${estAdmin ? `<button class="btn btn-lien petit" data-actif="${c.id}" data-valeur="${!c.actif}">${c.actif ? 'Bloquer' : 'Débloquer'}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : vide('Aucun client.');
    };
    let m; q.addEventListener('input', () => { clearTimeout(m); m = setTimeout(charger, 300); });
    fLangue.addEventListener('change', charger);
    const liste = document.getElementById('liste-clients');
    liste.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-actif]'); if (!b) return;
      try { await A.majUtilisateur(b.dataset.actif, { actif: b.dataset.valeur === 'true' }); notifier('Compte mis à jour.', 'succes'); charger(); } catch (err) { notifier(err.message, 'erreur'); }
    });
    liste.addEventListener('change', async (e) => {
      const s = e.target.closest('[data-langue]'); if (!s) return;
      try { await A.langueClient(s.dataset.langue, s.value); notifier(`Langue enregistrée : ${s.value === 'en' ? 'anglais' : 'français'}.`, 'succes'); } catch (err) { notifier(err.message, 'erreur'); charger(); }
    });
    await charger();
  }

  /* ---------- Demandes ---------- */
  async function demandes() {
    const ds = await A.demandes();
    compteur('demandes', ds.filter((d) => !d.traitee).length);
    contenu.innerHTML = entete('Demandes reçues') + (ds.length ? ds.map((d) => `<div class="carte-admin" style="${d.traitee ? 'opacity:.6' : ''}">
      <div class="flex entre"><div><span class="badge ${d.type === 'entreprise' ? 'or' : 'bleu'}">${d.type === 'entreprise' ? 'Devis entreprise' : 'Contact'}</span> <b>${echapper(d.nom)}</b>${d.entreprise ? ` · ${echapper(d.entreprise)}` : ''}</div><span class="petit texte-gris">${dateHeure(d.created_at)}</span></div>
      <p class="mt-1 mb-1"><a href="${UI.telLien(d.telephone)}">${echapper(d.telephone)}</a>${d.email ? ` · <a href="mailto:${echapper(d.email)}">${echapper(d.email)}</a>` : ''}${d.besoin ? ` · ${echapper(d.besoin)}` : ''}${d.vehicules ? ` · ${d.vehicules} véhicule(s)` : ''}${d.duree ? ` · ${echapper(d.duree)}` : ''}</p>
      <p style="white-space:pre-wrap">${echapper(d.message)}</p>
      <div class="flex"><button class="btn btn-contour btn-petit" data-demande="${d.id}" data-traitee="${!d.traitee}">${d.traitee ? 'Rouvrir' : `${icone('check')} Marquer comme traitée`}</button>
      <button class="btn btn-contour btn-petit" data-pf-demande="${d.id}">${icone('liste')} Pro forma</button>
      ${d.type === 'entreprise' ? `<button class="btn btn-contour btn-petit" data-pp-demande="${d.id}">${icone('entreprise')} Protocole de partenariat</button>` : ''}</div></div>`).join('') : vide('Aucune demande.'));
    const parId = (id) => ds.find((d) => String(d.id) === String(id));
    contenu.querySelectorAll('[data-pf-demande]').forEach((b) => b.addEventListener('click', () => {
      const d = parId(b.dataset.pfDemande);
      formulaireFacture('proforma', { client: { nom: d.entreprise || d.nom, entreprise: d.entreprise ? `À l’attention de ${d.nom}` : '', telephone: d.telephone, email: d.email || '' },
        demandeId: d.id, objet: [d.besoin, d.vehicules ? `${d.vehicules} véhicule(s)` : '', d.duree].filter(Boolean).join(' · ') || null,
        lignes: [{ designation: d.besoin ? `Location – ${d.besoin}` : 'Location de véhicule', quantite: 1, unite: 'jour', prixUnitaire: 0 }] });
    }));
    contenu.querySelectorAll('[data-pp-demande]').forEach((b) => b.addEventListener('click', () => {
      const d = parId(b.dataset.ppDemande);
      formulaireProtocole({ modele: 'entreprise', demandeId: d.id, partenaire: { raisonSociale: d.entreprise || '', representant: d.nom, telephone: d.telephone, email: d.email || '' } });
    }));
    contenu.querySelectorAll('[data-demande]').forEach((b) => b.addEventListener('click', async () => { await A.traiterDemande(b.dataset.demande, b.dataset.traitee === 'true'); demandes(); }));
  }

  /* ---------- Agences ---------- */
  async function agences() {
    const as = await A.agences();
    contenu.innerHTML = entete('Agences', `<button class="btn btn-principal btn-petit" id="ajouter">${icone('plus')} Ajouter une agence</button>`) +
      `<div class="carte-admin tableau-wrap"><table class="tableau"><thead><tr><th>Agence</th><th>Ville</th><th>Adresse</th><th>Horaires</th><th class="num">Véhicules</th><th>État</th></tr></thead><tbody>${as.map((a) => `<tr class="cliquable" data-agence="${echapper(a.id)}"><td><b>${echapper(a.nom)}</b>${a.aeroport ? ' ✈' : ''}</td><td>${echapper(a.ville)}</td><td>${echapper(a.adresse)}</td><td class="petit">${echapper(a.horaires)}</td><td class="num">${a.nb_vehicules}</td><td>${a.active ? '<span class="badge vert">Ouverte</span>' : '<span class="badge gris">Fermée</span>'}</td></tr>`).join('')}</tbody></table></div>`;
    const fiche = (a) => {
      const corps = ouvrirPanneau(a ? a.nom : 'Nouvelle agence', `<form novalidate>
        <div class="champ"><label>Identifiant (dans les adresses)</label><input class="saisie" name="id" value="${echapper(a?.id || '')}" ${a ? 'readonly' : ''} placeholder="ex. kamsar"></div>
        <div class="double"><div class="champ"><label>Nom</label><input class="saisie" name="nom" value="${echapper(a?.nom || '')}"></div><div class="champ"><label>Ville</label><input class="saisie" name="ville" value="${echapper(a?.ville || '')}"></div></div>
        <div class="champ"><label>Adresse</label><input class="saisie" name="adresse" value="${echapper(a?.adresse || '')}"></div>
        <div class="double"><div class="champ"><label>Téléphone</label><input class="saisie" name="telephone" value="${echapper(a?.telephone || '')}"></div><div class="champ"><label>Ordre d'affichage</label><input class="saisie" type="number" name="ordre" value="${a?.ordre ?? 10}"></div></div>
        <div class="champ"><label>Horaires</label><input class="saisie" name="horaires" value="${echapper(a?.horaires || 'Lun.–sam. 8 h – 18 h')}"></div>
        <div class="flex mb-1"><label class="case"><input type="checkbox" name="aeroport" ${a?.aeroport ? 'checked' : ''}> Agence aéroport</label><label class="case"><input type="checkbox" name="active" ${!a || a.active ? 'checked' : ''}> Ouverte aux réservations</label></div>
        <button class="btn btn-principal btn-bloc" type="submit">Enregistrer</button></form>`);
      const f = corps.querySelector('form');
      f.addEventListener('submit', (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); occupe(e.submitter, async () => {
        try { await A.enregistrerAgence(d.id, { ...d, telephone: d.telephone || null, ordre: Number(d.ordre), aeroport: f.aeroport.checked, active: f.active.checked }); notifier('Agence enregistrée.', 'succes'); fermerPanneau(); agences(); }
        catch (err) { afficherErreurs(f, err); }
      }); });
    };
    contenu.querySelectorAll('[data-agence]').forEach((tr) => tr.addEventListener('click', () => fiche(as.find((a) => a.id === tr.dataset.agence))));
    document.getElementById('ajouter').addEventListener('click', () => fiche(null));
  }

  /* ---------- Personnel ---------- */
  async function personnel() {
    const ps = await A.personnel();
    contenu.innerHTML = entete('Personnel') + `<div class="grille-2" style="align-items:start"><div class="carte-admin"><h2>Comptes</h2><table class="tableau"><tbody>${ps.map((p) => `<tr><td><b>${echapper(p.prenom)} ${echapper(p.nom)}</b><br><span class="petit texte-gris">${echapper(p.telephone)}</span></td><td><span class="badge ${p.role === 'admin' ? 'or' : 'bleu'}">${p.role === 'admin' ? 'Administrateur' : 'Agent'}</span></td><td>${p.id === moi.id ? '' : `<button class="btn btn-lien petit" data-actif="${p.id}" data-valeur="${!p.actif}">${p.actif ? 'Désactiver' : 'Réactiver'}</button>`}</td></tr>`).join('')}</tbody></table></div>
      <form class="carte-admin" id="f-perso" novalidate><h2>Ajouter un membre</h2>
        <div class="double"><div class="champ"><label>Prénom</label><input class="saisie" name="prenom"></div><div class="champ"><label>Nom</label><input class="saisie" name="nom"></div></div>
        <div class="double"><div class="champ"><label>Téléphone</label><input class="saisie" name="telephone"></div><div class="champ"><label>Rôle</label><select class="saisie" name="role"><option value="agent">Agent d'agence</option><option value="admin">Administrateur</option></select></div></div>
        <div class="champ"><label>Mot de passe provisoire</label><input class="saisie" name="motDePasse" type="text" autocomplete="off"><span class="aide">À transmettre de vive voix ; à changer à la première connexion.</span></div>
        <p class="petit texte-gris">Agent : réservations, planning, remise et retour des véhicules, état de la flotte. Administrateur : en plus, tarifs, flotte, agences, personnel et SMS.</p>
        <button class="btn btn-principal" type="submit">Créer le compte</button></form></div>`;
    const f = document.getElementById('f-perso');
    f.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
      try { await A.creerPersonnel({ ...Object.fromEntries(new FormData(f)), email: null }); notifier('Compte créé.', 'succes'); personnel(); } catch (err) { afficherErreurs(f, err); }
    }); });
    contenu.querySelectorAll('[data-actif]').forEach((b) => b.addEventListener('click', async () => { try { await A.majUtilisateur(b.dataset.actif, { actif: b.dataset.valeur === 'true' }); personnel(); } catch (err) { notifier(err.message, 'erreur'); } }));
  }

  /* ---------- Paramètres ---------- */
  async function parametres() {
    const p = await A.parametres();
    const champ = (cle, lib, aide = '', type = 'text') => `<div class="champ"><label>${lib}</label><input class="saisie" name="${cle}" type="${type}" value="${echapper(p[cle])}">${aide ? `<span class="aide">${aide}</span>` : ''}</div>`;
    contenu.innerHTML = entete('Paramètres') + `<form id="f-param" novalidate>
      <div class="carte-admin"><h2>Coordonnées affichées sur le site</h2><div class="double">
        ${champ('contact.telephone', 'Téléphone')}${champ('contact.whatsapp', 'WhatsApp', 'Format international, ex. +224622087373')}
        ${champ('contact.email', 'E-mail')}${champ('contact.adresse', 'Adresse')}</div>${champ('contact.horaires', 'Horaires')}</div>
      <div class="carte-admin"><h2>Paiement à distance</h2><div class="double">
        ${champ('paiement.orange_money', 'Numéro marchand Orange Money', 'Affiché au client qui choisit Orange Money')}${champ('paiement.mtn_momo', 'Numéro marchand MTN MoMo')}</div>
        ${champ('paiement.banque', 'Coordonnées bancaires (virement)', 'Banque, titulaire, RIB')}</div>
      <div class="carte-admin"><h2>Tarifs des services (GNF TTC)</h2><div class="triple">
        ${champ('tarif.chauffeur_jour', 'Chauffeur, par jour', '', 'number')}${champ('tarif.protection_jour', 'Protection totale, par jour', '', 'number')}${champ('tarif.gps_jour', 'GPS, par jour', '', 'number')}
        ${champ('tarif.siege_enfant_jour', 'Siège enfant, par jour', '', 'number')}${champ('tarif.conducteur_additionnel_jour', 'Conducteur additionnel, par jour', '', 'number')}${champ('tarif.livraison', 'Livraison et reprise', '', 'number')}
        ${champ('tarif.aller_simple_ville', 'Aller simple, même ville', '', 'number')}${champ('tarif.aller_simple_interville', 'Aller simple, autre ville', '', 'number')}${champ('tarif.interieur_pct', 'Supplément intérieur du pays (%)', '', 'number')}
        ${champ('tarif.annulation_heures', 'Annulation gratuite jusqu’à (heures)', '', 'number')}
        <div class="champ"><label>Chauffeur obligatoire à l'intérieur du pays</label><select class="saisie" name="tarif.interieur_chauffeur"><option value="oui" ${p['tarif.interieur_chauffeur'] !== 'non' ? 'selected' : ''}>Oui</option><option value="non" ${p['tarif.interieur_chauffeur'] === 'non' ? 'selected' : ''}>Non</option></select></div></div>
        <p class="petit texte-gris mb-0">Remises de durée appliquées automatiquement : −5 % dès 4 jours, −10 % dès 7 jours, −15 % dès 14 jours, −20 % dès 30 jours.</p></div>
      <div class="carte-admin"><h2>Devises (affichage indicatif)</h2><div class="double">
        ${champ('devises.eur', 'GNF pour 1 euro (€)', 'Le franc CFA (XOF) en est déduit', 'number')}${champ('devises.usd', 'GNF pour 1 dollar ($)', '', 'number')}</div>
        <p class="petit texte-gris mb-0">Les visiteurs étrangers peuvent afficher l’équivalent des prix dans leur devise ; la location se paie toujours en GNF. Mettez ces taux à jour régulièrement.</p></div>
      <div class="carte-admin"><h2>Identité de l’entreprise (factures et protocoles)</h2><div class="double">
        ${champ('entreprise.raison_sociale', 'Raison sociale')}${champ('entreprise.representant', 'Représentant légal', 'Signataire des protocoles')}
        ${champ('entreprise.fonction', 'Fonction du représentant')}${champ('entreprise.fonction_en', 'Fonction du représentant, en anglais', 'Documents en anglais, ex. Managing Director')}
        ${champ('entreprise.rccm', 'RCCM', 'Imprimé sur les factures et protocoles')}
        ${champ('entreprise.nif', 'NIF')}</div>
        <p class="petit texte-gris">L’adresse, le téléphone, l’e-mail et les coordonnées de paiement repris sur les documents sont ceux des cartes ci-dessus.</p>
        <h3>Factures</h3><div class="triple">
        ${champ('facture.tva_pct', 'TVA (%)', '0 si vos prix sont nets de TVA ; 18 pour la TVA guinéenne', 'number')}${champ('facture.validite_jours', 'Validité des pro forma (jours)', '', 'number')}${champ('facture.echeance_jours', 'Échéance des factures (jours)', '', 'number')}</div>
        <div class="champ"><label>Conditions de paiement par défaut</label><textarea class="saisie" name="facture.conditions" rows="2">${echapper(p['facture.conditions'])}</textarea></div>
        <div class="champ"><label>Conditions de paiement par défaut, en anglais</label><textarea class="saisie" name="facture.conditions_en" rows="2">${echapper(p['facture.conditions_en'])}</textarea></div></div>
      <div class="carte-admin"><h2>SMS (Nimba SMS)</h2><div class="double">
        <div class="champ"><label>Mode</label><select class="saisie" name="sms.mode">${[['production', 'Envoi réel'], ['test', 'Test (tout vers le numéro de test)'], ['desactive', 'Désactivé']].map(([k, l]) => `<option value="${k}" ${p['sms.mode'] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${champ('sms.numero_test', 'Numéro de test')}${champ('sms.expediteur', 'Nom d’expéditeur')}${champ('sms.service_id', 'Service ID')}${champ('sms.secret', 'Secret', 'Laisser tel quel pour ne pas le changer', 'password')}
        ${champ('sms.telephone_equipe', 'Téléphone de l’équipe', 'Prévenu à chaque réservation et demande')}</div>
        <div class="flex"><input class="saisie" id="tel-test" placeholder="Numéro pour un SMS d’essai" style="max-width:260px"><button class="btn btn-contour btn-petit" type="button" id="essai">Envoyer un SMS d’essai</button></div></div>
      <div class="carte-admin"><h2>E-mails (Resend)</h2><div class="double">
        <div class="champ"><label>Mode</label><select class="saisie" name="email.mode">${[['production', 'Envoi réel'], ['test', 'Test (tout vers l’adresse de test)'], ['desactive', 'Désactivé']].map(([k, l]) => `<option value="${k}" ${p['email.mode'] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${champ('email.expediteur', 'Expéditeur', 'Adresse d’un domaine vérifié chez Resend, ex. allbusiness224 <reservations@votre-domaine.com>')}
        ${champ('email.equipe', 'E-mail de l’équipe', 'Reçoit les nouvelles réservations et demandes (vide : e-mail de contact)')}${champ('email.adresse_test', 'Adresse de test')}</div>
        <p class="petit texte-gris">Les clients qui ont renseigné leur e-mail reçoivent le récapitulatif, la confirmation, le paiement, la remise des clés, le retour et les rappels. Les réponses arrivent à l’e-mail de contact.</p>
        <div class="flex"><input class="saisie" id="email-test" type="email" placeholder="Adresse pour un e-mail d’essai" style="max-width:260px"><button class="btn btn-contour btn-petit" type="button" id="essai-email">Envoyer un e-mail d’essai</button></div></div>
      <button class="btn btn-principal btn-large" type="submit">Enregistrer les paramètres</button></form>`;
    const f = document.getElementById('f-param');
    f.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
      try { await A.enregistrerParametres(Object.fromEntries(new FormData(f))); reglagesDocs = null; notifier('Paramètres enregistrés.', 'succes'); } catch (err) { afficherErreurs(f, err); }
    }); });
    document.getElementById('essai-email').addEventListener('click', (e) => occupe(e.currentTarget, async () => {
      try { const r = await A.essaiEmail(document.getElementById('email-test').value); notifier(r.statut === 'envoye' ? 'E-mail d’essai envoyé.' : `Non envoyé : ${r.erreur || r.statut}`, r.statut === 'envoye' ? 'succes' : 'erreur'); } catch (err) { notifier(err.message, 'erreur'); }
    }));
    document.getElementById('essai').addEventListener('click', (e) => occupe(e.currentTarget, async () => {
      try { const r = await A.testSms(document.getElementById('tel-test').value); notifier(r.statut === 'envoye' ? `SMS envoyé à ${r.telephone}.` : `Non envoyé : ${r.erreur || r.statut}`, r.statut === 'envoye' ? 'succes' : 'erreur'); } catch (err) { notifier(err.message, 'erreur'); }
    }));
  }

  async function sms() {
    const [ls, p, m] = await Promise.all([A.sms(), A.push(), A.emails()]);
    const a = p.appareils, c = p.canaux;
    const canal = (ok, nom) => `<span class="badge ${ok ? 'vert' : 'gris'}">${nom} ${ok ? 'actif' : 'à configurer'}</span>`;
    contenu.innerHTML = entete('Journal des SMS, e-mails et notifications') + `
      <div id="zone-push" class="mb-1"></div>
      <div class="carte-admin mb-1"><h2>${icone('cloche')} Notifications push</h2>
        <p class="texte-gris">${a.clients} appareil(s) client, ${a.equipe} appareil(s) de l’équipe — navigateur / application installée : ${a.web}, Android : ${a.android}, iPhone : ${a.ios}.</p>
        <p>${canal(c.web, 'Navigateur et application installée')} ${canal(c.android, 'Application Android')} ${canal(c.ios, 'Application iPhone')}</p>
        ${p.journal.length ? `<div class="tableau-wrap"><table class="tableau"><thead><tr><th>Date</th><th>Destinataire</th><th>Motif</th><th>Notification</th><th>Appareils</th></tr></thead><tbody>${p.journal.map((j) => `<tr><td class="petit">${dateHeure(j.created_at)}</td><td>${j.prenom ? echapper(`${j.prenom} ${j.nom}`) : 'Équipe'}</td><td>${echapper(j.motif)}</td><td class="petit">${echapper(j.titre)}</td><td><span class="badge ${j.reussis === j.appareils ? 'vert' : j.reussis ? 'or' : 'rouge'}">${j.reussis}/${j.appareils}</span>${j.erreur ? `<br><span class="petit texte-gris">${echapper(j.erreur)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>` : vide('Aucune notification envoyée pour l’instant.')}
      </div>
      <div class="carte-admin mb-1 tableau-wrap"><h2>${icone('message')} E-mails</h2>
        ${m.resend ? '' : '<div class="encadre mb-1"><span>Resend n’est pas encore relié au projet Vercel : les e-mails sont journalisés sans être envoyés.</span></div>'}
        ${m.emails.length ? `<table class="tableau"><thead><tr><th>Date</th><th>Destinataire</th><th>Motif</th><th>Sujet</th><th>État</th></tr></thead><tbody>${m.emails.map((x) => `<tr><td class="petit">${dateHeure(x.created_at)}</td><td>${echapper(x.destinataire)}</td><td>${echapper(x.motif)}</td><td class="petit">${echapper(x.sujet)}</td><td><span class="badge ${{ envoye: 'vert', echec: 'rouge', simule: 'gris' }[x.statut]}">${x.statut}</span>${x.erreur ? `<br><span class="petit texte-gris">${echapper(x.erreur)}</span>` : ''}</td></tr>`).join('')}</tbody></table>` : vide('Aucun e-mail.')}</div>
      <div class="carte-admin tableau-wrap"><h2>${icone('sms')} SMS</h2>${ls.length ? `<table class="tableau"><thead><tr><th>Date</th><th>Destinataire</th><th>Motif</th><th>Message</th><th>État</th></tr></thead><tbody>${ls.map((s) => `<tr><td class="petit">${dateHeure(s.created_at)}</td><td>${echapper(s.telephone)}</td><td>${echapper(s.motif)}</td><td class="petit">${echapper(s.message)}</td><td><span class="badge ${{ envoye: 'vert', echec: 'rouge', simule: 'gris' }[s.statut]}">${s.statut}</span>${s.erreur ? `<br><span class="petit texte-gris">${echapper(s.erreur)}</span>` : ''}</td></tr>`).join('')}</tbody></table>` : vide('Aucun SMS.')}</div>`;
    UI.push.carte(document.getElementById('zone-push'), { equipe: true });
  }

  /* ---------- Documents : partage commun (factures et protocoles) ---------- */
  let reglagesDocs = null;   // identité de l'entreprise, TVA, modèles : rechargés après un changement de paramètres
  const reglages = async () => (reglagesDocs ??= await A.reglagesDocuments());
  const lienDoc = (jeton, langue) => `${location.origin}${langue === 'en' ? '/en' : ''}/document.html?d=${encodeURIComponent(jeton)}`;
  const LANGUES_DOC = { fr: 'Français', en: 'English (anglais)' };
  const badgeLangue = (l) => (l === 'en' ? ' <span class="badge gris" title="Document en anglais">EN</span>' : '');
  /** Traduction d'un libellé du site (catalogue i18n.js), pour préremplir un document en anglais. */
  const enAnglais = (texte) => (window.AB_I18N ? AB_I18N.traduire(texte, 'en', true) : texte);
  const champLangue = (val) => `<div class="champ"><label>Langue du document</label><select class="saisie" name="langue">${Object.entries(LANGUES_DOC).map(([k, l]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="aide">Celle du destinataire : document, lien, SMS et formulaire d’acceptation dans cette langue.</span></div>`;
  const MODES_REGLEMENT = { especes: 'Espèces', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', virement: 'Virement bancaire', carte: 'Carte bancaire', cheque: 'Chèque' };
  /** Bloc « Envoyer au destinataire » : lien, WhatsApp, SMS, e-mail. */
  function blocPartage(corps, { genre, id, jeton, langue, telephone, email, sujet, message, apresSms }) {
    const lien = lienDoc(jeton, langue), texte = `${message}\n${lien}`;
    const corpsMail = langue === 'en' ? `Dear Sir or Madam,\n\n${message}\n${lien}\n\nKind regards,\nallbusiness224` : `Bonjour,\n\n${message}\n${lien}\n\nCordialement,\nallbusiness224`;
    const zone = corps.querySelector('[data-partage]');
    zone.innerHTML = `<h3>${icone('message')} Envoyer au destinataire${langue === 'en' ? ' <span class="badge gris">en anglais</span>' : ''}</h3>
      <div class="partage-lien"><input class="saisie" readonly value="${echapper(lien)}" aria-label="Lien du document"><button type="button" class="btn btn-contour btn-petit" data-copier>Copier le lien</button></div>
      <div class="flex mt-1">
        <a class="btn btn-petit btn-whatsapp" href="${telephone ? UI.waLien(telephone, texte) : 'https://wa.me/?text=' + encodeURIComponent(texte)}" target="_blank" rel="noopener">${icone('whatsapp')} WhatsApp</a>
        <button type="button" class="btn btn-petit btn-contour" data-sms>${icone('sms')} SMS</button>
        <a class="btn btn-petit btn-contour" href="mailto:${echapper(email || '')}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corpsMail)}">${icone('mail')} E-mail</a>
        <a class="btn btn-petit btn-contour" href="${echapper(lien)}" target="_blank" rel="noopener">${icone('imprimer')} Aperçu</a>
        <a class="btn btn-petit btn-principal" href="/api/documents/${encodeURIComponent(jeton)}/pdf" download>${icone('fleche')} Télécharger le PDF</a>
      </div>`;
    zone.querySelector('[data-copier]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(lien); } catch (e) { zone.querySelector('input').select(); document.execCommand('copy'); }
      notifier('Lien copié.', 'succes');
    });
    zone.querySelector('[data-sms]').addEventListener('click', (e) => {
      const tel = prompt('Numéro du destinataire :', telephone || '');
      if (!tel) return;
      occupe(e.currentTarget, async () => {
        try {
          const r = await A.smsDocument(genre, id, tel);
          notifier(r.statut === 'envoye' ? 'SMS envoyé.' : r.statut === 'simule' ? 'SMS enregistré (envoi désactivé ou en test).' : `SMS non envoyé : ${r.erreur || r.statut}`, r.statut === 'echec' ? 'erreur' : 'succes');
          if (apresSms) apresSms();
        } catch (err) { notifier(err.message, 'erreur'); }
      });
    });
  }

  /* ---------- Factures pro forma et définitives ---------- */
  const STATUTS_FACTURE = {
    emise: ['En attente', 'or'], acceptee: ['Acceptée', 'vert'], refusee: ['Refusée', 'rouge'], convertie: ['Facturée', 'bleu'],
    payee: ['Payée', 'vert'], annulee: ['Annulée', 'gris'],
  };
  const badgeFacture = (f) => {
    const [lib, cls] = f.type === 'facture' && f.statut === 'emise' ? [f.montantPaye ? 'Payée en partie' : 'À payer', 'or'] : STATUTS_FACTURE[f.statut];
    return `<span class="badge ${cls}">${lib}</span>`;
  };
  const libType = (t) => (t === 'proforma' ? 'Pro forma' : 'Facture');
  let filtreFactures = { type: '', q: '' };

  async function factures() {
    contenu.innerHTML = entete('Factures', `<button class="btn btn-contour btn-petit" data-nouvelle="proforma">${icone('plus')} Pro forma</button><button class="btn btn-principal btn-petit" data-nouvelle="facture">${icone('plus')} Facture</button>`) + `
      <div class="kpis" id="kpis-factures"></div>
      <div class="carte-admin"><div class="flex mb-1">
        <select class="saisie" id="f-type" style="width:auto"><option value="">Pro forma et factures</option><option value="proforma">Pro forma</option><option value="facture">Factures définitives</option></select>
        <input class="saisie" id="f-q-fac" placeholder="Numéro, client, objet" style="flex:1;min-width:220px" value="${echapper(filtreFactures.q)}"></div>
        <div id="liste-factures"><div class="chargement"></div></div></div>`;
    contenu.querySelector('#f-type').value = filtreFactures.type;
    contenu.querySelectorAll('[data-nouvelle]').forEach((b) => b.addEventListener('click', () => formulaireFacture(b.dataset.nouvelle)));
    const charger = async () => {
      const { factures: fs, indicateurs: k } = await A.factures(filtreFactures.type, filtreFactures.q);
      document.getElementById('kpis-factures').innerHTML = `
        <div class="kpi ${Number(k.proformas_en_attente) ? 'alerte' : ''}"><span>Pro forma en attente de réponse</span><b>${nombre(Number(k.proformas_en_attente))}</b></div>
        <div class="kpi"><span>Reste à encaisser</span><b style="font-size:1.25rem">${gnf(Number(k.reste_a_encaisser))}</b></div>
        <div class="kpi"><span>Encaissé ce mois</span><b style="font-size:1.25rem">${gnf(Number(k.encaisse_mois))}</b></div>`;
      document.getElementById('liste-factures').innerHTML = fs.length ? `<div class="tableau-wrap"><table class="tableau"><thead><tr><th>Numéro</th><th>Client</th><th>Objet</th><th>Date</th><th class="num">Montant TTC</th><th>État</th></tr></thead><tbody>${fs.map((f) => `
        <tr class="cliquable" data-facture="${f.id}"><td><b>${echapper(f.numero)}</b>${badgeLangue(f.langue)}<br><span class="badge ${f.type === 'proforma' ? 'bleu' : 'or'}">${libType(f.type)}</span></td>
        <td>${echapper(f.client.nom)}${f.client.entreprise && f.client.entreprise !== f.client.nom ? `<br><span class="petit texte-gris">${echapper(f.client.entreprise)}</span>` : ''}</td>
        <td class="petit">${echapper(f.objet || f.lignes[0]?.designation || '')}</td>
        <td>${dateSimple(f.dateEmission)}${f.dateEcheance ? `<br><span class="petit texte-gris">${f.type === 'proforma' ? 'valable au' : 'échéance'} ${dateSimple(f.dateEcheance)}</span>` : ''}</td>
        <td class="num">${gnf(f.totalTtc)}${f.type === 'facture' && f.montantPaye && f.statut !== 'payee' ? `<br><span class="petit texte-gris">reste ${gnf(f.totalTtc - f.montantPaye)}</span>` : ''}</td>
        <td>${badgeFacture(f)}${f.consulteeAt && f.statut === 'emise' ? '<br><span class="petit texte-gris">consultée</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
        : vide('Aucun document. Créez une pro forma pour un devis, ou une facture pour un service rendu.');
    };
    document.getElementById('f-type').addEventListener('change', (e) => { filtreFactures.type = e.target.value; charger(); });
    let m; document.getElementById('f-q-fac').addEventListener('input', (e) => { clearTimeout(m); m = setTimeout(() => { filtreFactures.q = e.target.value; charger(); }, 300); });
    contenu.querySelector('#liste-factures').addEventListener('click', (e) => { const tr = e.target.closest('[data-facture]'); if (tr) detailFacture(tr.dataset.facture); });
    await charger();
  }

  async function detailFacture(id) {
    const corps = ouvrirPanneau('Facture', '<div class="chargement"></div>');
    panneau.classList.add('large');
    const { facture: f } = await A.facture(id);
    document.getElementById('panneau-titre').innerHTML = `${libType(f.type)} ${echapper(f.numero)} ${badgeFacture(f)}${badgeLangue(f.langue)}`;
    const reste = f.totalTtc - f.montantPaye;
    corps.innerHTML = `
      <div id="actions-facture" class="flex mb-1"></div>
      ${f.statut === 'acceptee' ? `<div class="encadre succes mb-1">${icone('check')} Acceptée en ligne par <b>${echapper(f.reponse?.nom || '')}</b> le ${dateHeure(f.reponse?.date)}. Vous pouvez la convertir en facture.</div>` : ''}
      ${f.statut === 'refusee' ? `<div class="encadre erreur mb-1">Refusée par ${echapper(f.reponse?.nom || 'le client')} le ${dateHeure(f.reponse?.date)}. Modifiez l’offre pour la proposer à nouveau.</div>` : ''}
      ${f.statut === 'annulee' ? `<div class="encadre erreur mb-1">Annulée${f.motifAnnulation ? ` : ${echapper(f.motifAnnulation)}` : ''}.</div>` : ''}
      <dl class="tableau-def">
        <dt>Client</dt><dd><b>${echapper(f.client.nom)}</b>${f.client.entreprise ? ` · ${echapper(f.client.entreprise)}` : ''}${f.client.telephone ? `<br><a href="${UI.telLien(f.client.telephone)}">${echapper(f.client.telephone)}</a>` : ''}${f.client.email ? ` · ${echapper(f.client.email)}` : ''}${f.client.adresse ? `<br>${echapper(f.client.adresse)}` : ''}${f.client.nif ? `<br>NIF ${echapper(f.client.nif)}` : ''}</dd>
        ${f.objet ? `<dt>Objet</dt><dd>${echapper(f.objet)}</dd>` : ''}
        <dt>Date</dt><dd>${dateSimple(f.dateEmission)}${f.dateEcheance ? ` · ${f.type === 'proforma' ? 'valable jusqu’au' : 'échéance le'} ${dateSimple(f.dateEcheance)}` : ''}</dd>
        ${f.reservationReference ? `<dt>Réservation</dt><dd><a href="#" data-resa="${f.reservationId}">${echapper(f.reservationReference)}</a></dd>` : ''}
        ${f.proformaNumero ? `<dt>Pro forma</dt><dd><a href="#" data-facture-lien="${f.proformaId}">${echapper(f.proformaNumero)}</a></dd>` : ''}
        ${f.factureNumero ? `<dt>Facture</dt><dd>${echapper(f.factureNumero)}</dd>` : ''}
        <dt>Suivi</dt><dd>${f.consulteeAt ? `Ouverte par le client le ${dateHeure(f.consulteeAt)}` : 'Pas encore ouverte par le client'}${f.creePar ? `<br><span class="petit texte-gris">Établie par ${echapper(f.creePar)} le ${dateHeure(f.createdAt)}</span>` : ''}</dd>
      </dl>
      <div class="tableau-wrap mt-1"><table class="tableau"><thead><tr><th>Désignation</th><th class="num">Qté</th><th class="num">Prix unitaire</th><th class="num">Montant</th></tr></thead><tbody>
        ${f.lignes.map((l) => `<tr><td>${echapper(l.designation)}</td><td class="num">${nombre(l.quantite)}${l.unite ? ' ' + echapper(l.unite) : ''}</td><td class="num">${gnf(l.prixUnitaire)}</td><td class="num">${gnf(Math.round(l.quantite * l.prixUnitaire))}</td></tr>`).join('')}
      </tbody></table></div>
      <ul class="lignes-prix mt-1">
        ${f.remise ? `<li class="remise"><span>Remise</span><span>− ${gnf(f.remise)}</span></li>` : ''}
        ${f.tvaPct ? `<li><span>Total HT</span><span>${gnf(f.totalHt)}</span></li><li><span>TVA ${nombre(f.tvaPct)} %</span><span>${gnf(f.montantTva)}</span></li>` : ''}
      </ul>
      <div class="total-prix"><span>Total ${f.tvaPct ? 'TTC' : ''}</span><b>${gnf(f.totalTtc)}</b></div>
      ${f.type === 'facture' ? `<h3 class="mt-2">Règlements</h3>${f.paiements.length ? `<ul class="lignes-prix">${f.paiements.map((p) => `<li><span>${dateSimple(p.date)} · ${MODES_REGLEMENT[p.mode] || p.mode}${p.reference ? ` · réf. ${echapper(p.reference)}` : ''}</span><span>${gnf(p.montant)}</span></li>`).join('')}</ul>` : '<p class="texte-gris">Aucun règlement enregistré.</p>'}
        ${f.statut !== 'annulee' ? `<div class="total-prix"><span>Reste à payer</span><b>${gnf(reste)}</b></div>` : ''}` : ''}
      ${f.notes ? `<h3 class="mt-2">Note interne</h3><p style="white-space:pre-wrap">${echapper(f.notes)}</p>` : ''}
      ${f.statut !== 'annulee' ? '<div class="carte-admin mt-2" data-partage></div>' : ''}`;
    corps.querySelector('[data-resa]')?.addEventListener('click', (e) => { e.preventDefault(); detailResa(f.reservationId); });
    corps.querySelector('[data-facture-lien]')?.addEventListener('click', (e) => { e.preventDefault(); detailFacture(f.proformaId); });
    if (f.statut !== 'annulee') blocPartage(corps, {
      genre: 'facture', id: f.id, jeton: f.jeton, langue: f.langue, telephone: f.client.telephone, email: f.client.email,
      ...(f.langue === 'en' ? {
        sujet: `${f.type === 'proforma' ? 'Pro forma invoice' : 'Invoice'} ${f.numero} – allbusiness224`,
        message: f.type === 'proforma' ? `Please find our offer (pro forma invoice ${f.numero}) for ${nombre(f.totalTtc).replace(/ /g, ',')} GNF. You can accept it online:` : `Please find your invoice ${f.numero} for ${nombre(f.totalTtc).replace(/ /g, ',')} GNF:`,
      } : {
        sujet: `${f.type === 'proforma' ? 'Facture pro forma' : 'Facture'} ${f.numero} – allbusiness224`,
        message: f.type === 'proforma' ? `Veuillez trouver notre offre (facture pro forma ${f.numero}) d'un montant de ${gnf(f.totalTtc)}. Vous pouvez l'accepter en ligne :` : `Veuillez trouver votre facture ${f.numero} d'un montant de ${gnf(f.totalTtc)} :`,
      }),
    });
    const actions = corps.querySelector('#actions-facture');
    const bouton = (lib, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-petit ${cls}`; b.innerHTML = lib; b.addEventListener('click', () => fn(b)); actions.append(b); };
    const executer = (fn, msg, suite) => (b) => occupe(b, async () => {
      try { const r = await fn(); notifier(msg, 'succes'); await (suite ? suite(r) : detailFacture(id)); if (location.hash === '#factures') factures(); } catch (e) { notifier(e.message, 'erreur'); }
    });
    if (f.type === 'proforma' && ['emise', 'acceptee'].includes(f.statut)) bouton(`${icone('check')} Convertir en facture`, 'btn-principal', (b) => {
      if (confirm(`Créer la facture définitive à partir de la pro forma ${f.numero} ?`)) executer(() => A.convertirFacture(id), 'Facture créée.', (r) => detailFacture(r.facture.id))(b);
    });
    if (f.type === 'proforma' && ['emise', 'refusee'].includes(f.statut)) bouton(`${icone('crayon')} Modifier`, 'btn-contour', () => formulaireFacture('proforma', f));
    if (f.type === 'proforma' && f.statut === 'emise') {
      bouton('Acceptée par le client', 'btn-contour', executer(() => A.statutFacture(id, 'acceptee'), 'Pro forma marquée acceptée.'));
      bouton('Refusée', 'btn-contour', executer(() => A.statutFacture(id, 'refusee'), 'Pro forma marquée refusée.'));
    }
    if (f.type === 'facture' && f.statut === 'emise') bouton(`${icone('argent')} Enregistrer un règlement`, 'btn-principal', () => formulaireReglement(f, reste));
    if (f.type === 'facture' && f.statut === 'emise' && !f.montantPaye) bouton(`${icone('crayon')} Modifier`, 'btn-contour', () => notifier('Une facture émise ne se modifie pas : annulez-la (motif) et établissez-en une nouvelle.', 'info'));
    if (!['annulee', 'convertie', 'payee'].includes(f.statut) && !f.montantPaye) bouton('Annuler', 'btn-danger', (b) => {
      const motif = prompt('Motif de l’annulation :');
      if (motif) executer(() => A.annulerFacture(id, motif), 'Document annulé.')(b);
    });
  }

  function formulaireReglement(f, reste) {
    const d = UI.modale(`<h2>Règlement · ${echapper(f.numero)}</h2><form novalidate>
      <div class="double"><div class="champ"><label>Montant (GNF)</label><input class="saisie" name="montant" type="number" min="1" max="${reste}" value="${reste}"></div>
      <div class="champ"><label>Date</label><input class="saisie" name="date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div></div>
      <div class="double"><div class="champ"><label>Mode</label><select class="saisie" name="mode">${Object.entries(MODES_REGLEMENT).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <div class="champ"><label>Référence (reçu, transaction…)</label><input class="saisie" name="reference"></div></div>
      <div class="actions"><button type="button" class="btn btn-contour" data-fermer>Annuler</button><button class="btn btn-principal" type="submit">Enregistrer</button></div></form>`);
    d.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      occupe(e.submitter, async () => {
        try { await A.paiementFacture(f.id, { ...v, montant: Number(v.montant), reference: v.reference || null }); d.close(); notifier('Règlement enregistré.', 'succes'); await detailFacture(f.id); if (location.hash === '#factures') factures(); } catch (err) { afficherErreurs(e.target, err); }
      });
    });
  }

  /** Formulaire de pro forma ou de facture. `init` : facture existante (modification) ou valeurs proposées (réservation, demande). */
  async function formulaireFacture(type, init = {}) {
    const modif = Boolean(init.id);
    const corps = ouvrirPanneau(modif ? `Modifier ${init.numero}` : type === 'proforma' ? 'Nouvelle facture pro forma' : 'Nouvelle facture', '<div class="chargement"></div>');
    panneau.classList.add('large');
    const { entreprise: e } = await reglages();
    const c = init.client || {};
    const plus = (jours) => new Date(Date.now() + jours * 86400_000).toISOString().slice(0, 10);
    const lignes = init.lignes?.length ? init.lignes : [{ designation: '', quantite: 1, unite: 'jour', prixUnitaire: 0 }];
    const ch = (nom, lib, val, attrs = '') => `<div class="champ"><label>${lib}</label><input class="saisie" name="${nom}" value="${echapper(val ?? '')}" ${attrs}></div>`;
    corps.innerHTML = `<form novalidate id="f-facture">
      <h3>Client</h3>
      <div class="double">${ch('clientNom', 'Nom du client ou de la société *', c.nom)}${ch('clientEntreprise', 'Entreprise / service', c.entreprise)}</div>
      <div class="double">${ch('clientTelephone', 'Téléphone', c.telephone, 'type="tel"')}${ch('clientEmail', 'E-mail', c.email, 'type="email"')}</div>
      <div class="double">${ch('clientAdresse', 'Adresse', c.adresse)}${ch('clientNif', 'NIF du client', c.nif)}</div>
      <h3 class="mt-1">Document</h3>
      ${champLangue(init.langue || 'fr')}
      ${ch('objet', 'Objet', init.objet, 'placeholder="ex. Mise à disposition de 3 Toyota Hilux avec chauffeur – mission Boké"')}
      <div class="double">${ch('dateEmission', 'Date', init.dateEmission || new Date().toISOString().slice(0, 10), 'type="date"')}
        ${ch('dateEcheance', type === 'proforma' ? 'Offre valable jusqu’au' : 'Date d’échéance', init.dateEcheance || plus(type === 'proforma' ? e.validiteJours : e.echeanceJours), 'type="date"')}</div>
      <h3 class="mt-1">Prestations</h3>
      <div class="lignes-facture"><div class="ligne-facture entete-lignes"><span>Désignation</span><span>Qté</span><span>Unité</span><span>Prix unitaire (GNF)</span><span>Montant</span><span></span></div><div id="lignes"></div></div>
      <button type="button" class="btn btn-contour btn-petit mt-1" id="ajout-ligne">${icone('plus')} Ajouter une ligne</button>
      <div class="double mt-1">${ch('remise', 'Remise globale (GNF)', init.remise || 0, 'type="number" min="0"')}${ch('tvaPct', 'TVA (%)', init.tvaPct ?? e.tvaPct, 'type="number" min="0" max="100" step="0.01"')}</div>
      <ul class="lignes-prix" id="totaux"></ul>
      <div class="total-prix"><span>Total TTC</span><b id="total-ttc">—</b></div>
      <div class="champ mt-1"><label>Conditions (visibles par le client)</label><textarea class="saisie" name="conditions" rows="3">${echapper(init.conditions ?? ((init.langue === 'en' ? e.conditionsEn : e.conditions) || ''))}</textarea></div>
      <div class="champ"><label>Note interne (jamais visible par le client)</label><textarea class="saisie" name="notes" rows="2">${echapper(init.notes || '')}</textarea></div>
      <button class="btn btn-principal btn-bloc" type="submit">${modif ? 'Enregistrer les modifications' : type === 'proforma' ? 'Créer la pro forma' : 'Créer la facture'}</button></form>`;
    const f = corps.querySelector('form'), zone = corps.querySelector('#lignes');
    const ligneHtml = (l) => `<div class="ligne-facture"><input class="saisie" data-k="designation" value="${echapper(l.designation)}" placeholder="ex. Location Toyota Land Cruiser V8" aria-label="Désignation">
      <input class="saisie" data-k="quantite" type="number" min="0" step="any" value="${l.quantite}" aria-label="Quantité">
      <input class="saisie" data-k="unite" value="${echapper(l.unite || '')}" placeholder="jour" aria-label="Unité">
      <input class="saisie" data-k="prixUnitaire" type="number" step="1" value="${l.prixUnitaire}" aria-label="Prix unitaire">
      <span class="num montant-ligne"></span><button type="button" class="btn-icone" data-suppr title="Supprimer la ligne" aria-label="Supprimer la ligne">${icone('fermer')}</button></div>`;
    zone.innerHTML = lignes.map(ligneHtml).join('');
    const lire = () => [...zone.querySelectorAll('.ligne-facture')].map((d) => Object.fromEntries([...d.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value])))
      .map((l) => ({ designation: l.designation.trim(), quantite: Number(l.quantite), unite: l.unite.trim() || null, prixUnitaire: Math.round(Number(l.prixUnitaire)) }));
    const recalculer = () => {
      const ls = lire();
      zone.querySelectorAll('.montant-ligne').forEach((s, i) => { s.textContent = nombre(Math.round(ls[i].quantite * ls[i].prixUnitaire || 0)); });
      const brut = ls.reduce((s, l) => s + Math.round((l.quantite || 0) * (l.prixUnitaire || 0)), 0);
      const remise = Number(f.remise.value) || 0, pct = Number(f.tvaPct.value) || 0, ht = brut - remise, tva = Math.round(ht * pct / 100);
      corps.querySelector('#totaux').innerHTML = `<li><span>Sous-total</span><span>${gnf(brut)}</span></li>${remise ? `<li class="remise"><span>Remise</span><span>− ${gnf(remise)}</span></li>` : ''}${pct ? `<li><span>Total HT</span><span>${gnf(ht)}</span></li><li><span>TVA ${pct} %</span><span>${gnf(tva)}</span></li>` : ''}`;
      corps.querySelector('#total-ttc').textContent = gnf(ht + tva);
    };
    zone.addEventListener('input', recalculer); f.remise.addEventListener('input', recalculer); f.tvaPct.addEventListener('input', recalculer);
    zone.addEventListener('click', (ev) => { const b = ev.target.closest('[data-suppr]'); if (b && zone.children.length > 1) { b.parentElement.remove(); recalculer(); } });
    corps.querySelector('#ajout-ligne').addEventListener('click', () => { zone.insertAdjacentHTML('beforeend', ligneHtml({ designation: '', quantite: 1, unite: 'jour', prixUnitaire: 0 })); zone.lastElementChild.querySelector('input').focus(); recalculer(); });
    recalculer();
    // Changement de langue : les conditions par défaut suivent (si elles n'ont pas été modifiées)
    f.langue.addEventListener('change', () => {
      const [avant, apres] = f.langue.value === 'en' ? [e.conditions, e.conditionsEn] : [e.conditionsEn, e.conditions];
      if (f.conditions.value.trim() === (avant || '').trim()) f.conditions.value = apres || '';
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      const vide = (x) => (x === '' ? null : x);
      const donnees = {
        type, clientNom: v.clientNom, clientEntreprise: vide(v.clientEntreprise), clientTelephone: vide(v.clientTelephone), clientEmail: vide(v.clientEmail),
        clientAdresse: vide(v.clientAdresse), clientNif: vide(v.clientNif), objet: vide(v.objet), dateEmission: vide(v.dateEmission), dateEcheance: vide(v.dateEcheance),
        lignes: lire().filter((l) => l.designation), remise: Number(v.remise) || 0, tvaPct: Number(v.tvaPct) || 0,
        conditions: vide(v.conditions), notes: vide(v.notes), reservationId: init.reservationId || null, demandeId: init.demandeId || null, langue: v.langue,
      };
      if (!donnees.lignes.length) { notifier('Ajoutez au moins une prestation.', 'erreur'); return; }
      occupe(ev.submitter, async () => {
        try {
          const r = modif ? await A.majFacture(init.id, donnees) : await A.creerFacture(donnees);
          notifier(modif ? 'Modifications enregistrées.' : `${libType(type)} ${r.facture.numero} créée.`, 'succes');
          await detailFacture(r.facture.id);
          if (location.hash === '#factures') factures();
        } catch (err) { afficherErreurs(f, err); }
      });
    });
  }

  /* ---------- Protocoles de partenariat ---------- */
  const STATUTS_PROTOCOLE = { brouillon: ['Brouillon', 'gris'], envoye: ['Envoyé', 'or'], accepte: ['Accepté', 'vert'], refuse: ['Refusé', 'rouge'], annule: ['Annulé', 'gris'] };
  const badgeProtocole = (p) => `<span class="badge ${STATUTS_PROTOCOLE[p.statut][1]}">${STATUTS_PROTOCOLE[p.statut][0]}</span>`;

  async function protocoles() {
    const ps = await A.protocoles();
    contenu.innerHTML = entete('Partenariats', `<button class="btn btn-principal btn-petit" id="nouveau-protocole">${icone('plus')} Nouveau protocole</button>`) + `
      <div class="carte-admin">${ps.length ? `<div class="tableau-wrap"><table class="tableau"><thead><tr><th>Numéro</th><th>Partenaire</th><th>Type de partenariat</th><th>Date</th><th>État</th></tr></thead><tbody>${ps.map((p) => `
        <tr class="cliquable" data-protocole="${p.id}"><td><b>${echapper(p.numero)}</b>${badgeLangue(p.langue)}</td>
        <td>${echapper(p.partenaire.raisonSociale)}<br><span class="petit texte-gris">${echapper(p.partenaire.representant)}${p.partenaire.fonction ? `, ${echapper(p.partenaire.fonction)}` : ''}</span></td>
        <td class="petit">${echapper(p.modeleLibelle.split(' (')[0])}</td>
        <td>${dateSimple(p.createdAt)}${p.reponse ? `<br><span class="petit texte-gris">réponse le ${dateSimple(p.reponse.date)}</span>` : ''}</td>
        <td>${badgeProtocole(p)}${p.consulteAt && p.statut === 'envoye' ? '<br><span class="petit texte-gris">consulté</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
        : vide('Aucun protocole. Proposez un partenariat à une entreprise, un hôtel, une agence de voyage ou un propriétaire de véhicules.')}</div>`;
    document.getElementById('nouveau-protocole').addEventListener('click', () => formulaireProtocole());
    contenu.querySelectorAll('[data-protocole]').forEach((tr) => tr.addEventListener('click', () => detailProtocole(tr.dataset.protocole)));
  }

  const champsConditions = (modele, c = {}) => {
    const n = (nom, lib, val, attrs = '') => `<div class="champ"><label>${lib}</label><input class="saisie" name="c.${nom}" type="number" value="${val ?? ''}" ${attrs}></div>`;
    const propres = {
      entreprise: n('remisePct', 'Remise sur les tarifs publics (%)', c.remisePct, 'min="0" max="100" step="0.5"'),
      apporteur: n('commissionPct', 'Commission de l’apporteur (%)', c.commissionPct, 'min="0" max="100" step="0.5"'),
      proprietaire: n('partageProprietairePct', 'Part reversée au propriétaire (%)', c.partageProprietairePct, 'min="0" max="100" step="0.5"') + n('vehicules', 'Nombre de véhicules confiés', c.vehicules, 'min="0"'),
    }[modele];
    return `<div class="triple">${propres}${n('dureeMois', 'Durée (mois)', c.dureeMois, 'min="1" max="120"')}${n('delaiPaiement', 'Délai de paiement (jours)', c.delaiPaiement, 'min="0" max="180"')}
      <div class="champ"><label>Date d’effet</label><input class="saisie" name="c.dateEffet" type="date" value="${c.dateEffet || ''}"><span class="aide">Vide : à la signature</span></div></div>
      <div class="champ"><label>Conditions particulières (facultatif, ajoutées en dernier article)</label><textarea class="saisie" name="c.conditionsParticulieres" rows="2">${echapper(c.conditionsParticulieres || '')}</textarea></div>`;
  };
  const champsPartenaire = (p = {}) => {
    const ch = (nom, lib, val, attrs = '') => `<div class="champ"><label>${lib}</label><input class="saisie" name="partenaire${nom}" value="${echapper(val ?? '')}" ${attrs}></div>`;
    return `<div class="double">${ch('RaisonSociale', 'Raison sociale *', p.raisonSociale)}${ch('Adresse', 'Adresse', p.adresse)}</div>
      <div class="double">${ch('Representant', 'Représenté(e) par *', p.representant)}${ch('Fonction', 'Fonction', p.fonction, 'placeholder="ex. Directeur général"')}</div>
      <div class="double">${ch('Telephone', 'Téléphone', p.telephone, 'type="tel"')}${ch('Email', 'E-mail', p.email, 'type="email"')}</div>
      <div class="double">${ch('Rccm', 'RCCM', p.rccm)}${ch('Nif', 'NIF', p.nif)}</div>`;
  };
  /** Lit le formulaire : champs « partenaire… » tels quels, champs « c.… » rassemblés dans conditions. */
  const lireProtocole = (f) => {
    const v = Object.fromEntries(new FormData(f)), d = { conditions: {} };
    for (const [k, x] of Object.entries(v)) {
      if (k.startsWith('c.')) { const cle = k.slice(2); if (x !== '') d.conditions[cle] = cle === 'conditionsParticulieres' || cle === 'dateEffet' ? x : Number(x); else if (['dateEffet', 'conditionsParticulieres', 'vehicules'].includes(cle)) d.conditions[cle] = null; }
      else d[k] = x === '' ? null : x;
    }
    return d;
  };

  async function formulaireProtocole(init = {}) {
    const { modeles, conditionsParDefaut } = await reglages();
    const corps = ouvrirPanneau('Nouveau protocole de partenariat', `<form novalidate>
      <div class="double"><div class="champ"><label>Type de partenariat</label><select class="saisie" name="modele">${Object.entries(modeles).map(([k, l]) => `<option value="${k}" ${init.modele === k ? 'selected' : ''}>${echapper(l)}</option>`).join('')}</select></div>
      ${champLangue(init.langue || 'fr')}</div>
      <h3 class="mt-1">Partenaire</h3>${champsPartenaire(init.partenaire)}
      <h3 class="mt-1">Conditions</h3><div id="conditions"></div>
      <p class="petit texte-gris">Le texte complet est généré à partir de ces informations. Vous pourrez le relire et le modifier librement avant de l’envoyer.</p>
      <button class="btn btn-principal btn-bloc" type="submit">Générer le protocole</button></form>`);
    panneau.classList.add('large');
    const f = corps.querySelector('form');
    const majConditions = () => { corps.querySelector('#conditions').innerHTML = champsConditions(f.modele.value, conditionsParDefaut[f.modele.value]); };
    f.modele.addEventListener('change', majConditions); majConditions();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = { ...lireProtocole(f), demandeId: init.demandeId || null };
      occupe(e.submitter, async () => {
        try { const r = await A.creerProtocole(d); notifier(`Protocole ${r.protocole.numero} créé : relisez-le puis envoyez-le.`, 'succes'); await detailProtocole(r.protocole.id); if (location.hash === '#protocoles') protocoles(); } catch (err) { afficherErreurs(f, err); }
      });
    });
  }

  async function detailProtocole(id) {
    const corps = ouvrirPanneau('Protocole', '<div class="chargement"></div>');
    panneau.classList.add('large');
    const { protocole: p } = await A.protocole(id);
    document.getElementById('panneau-titre').innerHTML = `${echapper(p.numero)} ${badgeProtocole(p)}${badgeLangue(p.langue)}`;
    const modifiable = !['accepte', 'annule'].includes(p.statut);
    corps.innerHTML = `
      <div id="actions-protocole" class="flex mb-1"></div>
      ${p.statut === 'accepte' ? `<div class="encadre succes mb-1">${icone('check')} Accepté par <b>${echapper(p.reponse?.nom || '')}</b>${p.reponse?.fonction ? `, ${echapper(p.reponse.fonction)}` : ''}, le ${dateHeure(p.reponse?.date)}.${p.reponse?.commentaire ? `<br>« ${echapper(p.reponse.commentaire)} »` : ''}</div>` : ''}
      ${p.statut === 'refuse' ? `<div class="encadre erreur mb-1">Refusé par ${echapper(p.reponse?.nom || 'le partenaire')} le ${dateHeure(p.reponse?.date)}.${p.reponse?.commentaire ? `<br>« ${echapper(p.reponse.commentaire)} »` : ''}<br>Modifiez le texte et enregistrez : le protocole sera de nouveau proposé.</div>` : ''}
      ${p.statut === 'brouillon' ? `<div class="encadre info mb-1">${icone('info')} Brouillon : relisez et ajustez le texte ci-dessous, puis cliquez sur « Valider pour envoi » pour obtenir le lien à partager (WhatsApp, SMS, e-mail).</div>` : ''}
      <p class="petit texte-gris">${echapper(p.modeleLibelle)} · créé le ${dateHeure(p.createdAt)}${p.creePar ? ` par ${echapper(p.creePar)}` : ''}${p.envoyeAt ? ` · envoyé le ${dateHeure(p.envoyeAt)}` : ''}${p.consulteAt ? ` · ouvert par le partenaire le ${dateHeure(p.consulteAt)}` : ''}</p>
      ${!['annule', 'brouillon'].includes(p.statut) ? '<div class="carte-admin" data-partage></div>' : ''}
      <form novalidate id="f-protocole">
        ${champLangue(p.langue)}
        <h3 class="mt-1">Partenaire</h3>${champsPartenaire(p.partenaire)}
        <h3 class="mt-1">Conditions</h3>${champsConditions(p.modele, p.conditions)}
        <div class="champ"><label>Objet</label><input class="saisie" name="objet" value="${echapper(p.objet)}"></div>
        <div class="champ"><label>Texte du protocole</label><textarea class="saisie texte-protocole" name="contenu" rows="22">${echapper(p.contenu)}</textarea>
          <span class="aide">Une ligne « Article N – Titre » ouvre un article ; une ligne commençant par « - » est un point de liste.</span></div>
        ${modifiable ? `<div class="flex"><button class="btn btn-principal" type="submit">Enregistrer le texte</button><button class="btn btn-contour" type="button" id="regenerer">Régénérer depuis le modèle</button></div>` : ''}
      </form>`;
    const f = corps.querySelector('#f-protocole');
    if (!modifiable) f.querySelectorAll('input, textarea, select').forEach((i) => { i.disabled = true; });
    if (!['annule', 'brouillon'].includes(p.statut)) blocPartage(corps, {
      genre: 'protocole', id: p.id, jeton: p.jeton, langue: p.langue, telephone: p.partenaire.telephone, email: p.partenaire.email,
      ...(p.langue === 'en' ? {
        sujet: `Partnership proposal ${p.numero} – allbusiness224`,
        message: `We are pleased to propose a partnership agreement (${p.numero}). You can read and accept it online:`,
      } : {
        sujet: `Proposition de partenariat ${p.numero} – allbusiness224`,
        message: `Nous avons le plaisir de vous proposer un protocole de partenariat (${p.numero}). Vous pouvez le lire et l'accepter en ligne :`,
      }),
    });
    const enregistrer = (regenerer) => async (e) => {
      e.preventDefault();
      const d = lireProtocole(f);
      const changeLangue = d.langue !== p.langue;
      if ((regenerer || changeLangue) && !confirm(changeLangue ? `Passer le protocole en ${d.langue === 'en' ? 'anglais' : 'français'} ? Le texte sera régénéré dans cette langue ; vos modifications manuelles du texte seront perdues.` : 'Remplacer le texte actuel par un texte généré à partir du modèle et des informations ci-dessus ? Vos modifications manuelles du texte seront perdues.')) return;
      occupe(regenerer ? e.currentTarget : e.submitter, async () => {
        try { await A.majProtocole(id, { ...d, regenerer }); notifier(regenerer ? 'Texte régénéré.' : 'Protocole enregistré.', 'succes'); await detailProtocole(id); if (location.hash === '#protocoles') protocoles(); } catch (err) { afficherErreurs(f, err); }
      });
    };
    if (modifiable) { f.addEventListener('submit', enregistrer(false)); corps.querySelector('#regenerer').addEventListener('click', enregistrer(true)); }
    const actions = corps.querySelector('#actions-protocole');
    const bouton = (lib, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = `btn btn-petit ${cls}`; b.innerHTML = lib; b.addEventListener('click', () => fn(b)); actions.append(b); };
    const executer = (fn, msg) => (b) => occupe(b, async () => {
      try { await fn(); notifier(msg, 'succes'); await detailProtocole(id); if (location.hash === '#protocoles') protocoles(); } catch (e) { notifier(e.message, 'erreur'); }
    });
    if (['brouillon', 'refuse'].includes(p.statut)) bouton(`${icone('check')} Valider pour envoi`, 'btn-principal', executer(() => A.envoyerProtocole(id), 'Protocole prêt : partagez le lien au partenaire.'));
    if (['envoye', 'brouillon'].includes(p.statut)) bouton('Signé sur papier', 'btn-contour', (b) => { if (confirm('Enregistrer ce protocole comme accepté (signature papier) ?')) executer(() => A.statutProtocole(id, 'accepte'), 'Protocole marqué accepté.')(b); });
    if (p.statut === 'envoye') bouton('Refusé', 'btn-contour', executer(() => A.statutProtocole(id, 'refuse'), 'Protocole marqué refusé.'));
    if (p.statut !== 'annule') bouton('Annuler', 'btn-danger', (b) => { if (confirm('Annuler ce protocole ? Le lien ne permettra plus de l’accepter.')) executer(() => A.statutProtocole(id, 'annule'), 'Protocole annulé.')(b); });
  }

  /* ---------- Navigation ---------- */
  const VUES = { tableau, reservations, planning, flotte, clients, demandes, factures, protocoles, agences, personnel, parametres, sms };
  async function rafraichir() {
    const id = location.hash.slice(1);
    const vue = RUBRIQUES.some(([r]) => r === id) ? id : 'tableau';
    menu.querySelectorAll('[data-rubrique]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.rubrique === vue)));
    try { await VUES[vue](); } catch (e) { contenu.innerHTML = `<div class="encadre erreur">${icone('attention')} ${echapper(e.message)}</div>`; }
  }
  window.addEventListener('hashchange', () => { fermerPanneau(); rafraichir(); });
  await rafraichir();
  if (location.hash.slice(1) !== 'tableau' && location.hash) A.tableau().then((t) => { compteur('reservations', t.indicateurs.a_confirmer + t.indicateurs.paiements_a_verifier); compteur('demandes', t.indicateurs.demandes); }).catch(() => {});
})();
