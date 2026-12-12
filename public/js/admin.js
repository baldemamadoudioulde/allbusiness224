/* Back-office : agents d'agence et administrateurs. */
(async function () {
  const { icone, echapper, gnf, nombre, dateHeure, dateSimple, badgeStatut, badgePaiement, MODES, notifier, occupe, afficherErreurs, visuelVehicule, transmission } = UI;
  const A = Store.admin;
  const moi = await Store.chargerSession();
  if (!moi || moi.role === 'client') { location.replace('connexion.html?retour=admin.html'); return; }
  const estAdmin = moi.role === 'admin';
  document.getElementById('moi').textContent = `${moi.prenom} ${moi.nom} · ${estAdmin ? 'Administrateur' : 'Agent'}`;
  document.getElementById('deconnexion').addEventListener('click', async (e) => { e.preventDefault(); await Store.deconnecter(); location.href = 'index.html'; });
  const ref = await Store.referentiel();
  const contenu = document.getElementById('contenu');

  const RUBRIQUES = [
    ['tableau', 'Tableau de bord', 'tableau'], ['reservations', 'Réservations', 'liste'], ['planning', 'Planning', 'calendrier'],
    ['flotte', 'Flotte', 'voiture'], ['clients', 'Clients', 'groupe'], ['demandes', 'Demandes', 'message'],
    ...(estAdmin ? [['agences', 'Agences', 'lieu'], ['personnel', 'Personnel', 'utilisateur'], ['parametres', 'Paramètres', 'reglages'], ['sms', 'Journal des SMS', 'sms']] : []),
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
      <button class="btn btn-contour btn-petit" data-demande="${d.id}" data-traitee="${!d.traitee}">${d.traitee ? 'Rouvrir' : `${icone('check')} Marquer comme traitée`}</button></div>`).join('') : vide('Aucune demande.'));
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
      <div class="carte-admin"><h2>SMS (Nimba SMS)</h2><div class="double">
        <div class="champ"><label>Mode</label><select class="saisie" name="sms.mode">${[['production', 'Envoi réel'], ['test', 'Test (tout vers le numéro de test)'], ['desactive', 'Désactivé']].map(([k, l]) => `<option value="${k}" ${p['sms.mode'] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${champ('sms.numero_test', 'Numéro de test')}${champ('sms.expediteur', 'Nom d’expéditeur')}${champ('sms.service_id', 'Service ID')}${champ('sms.secret', 'Secret', 'Laisser tel quel pour ne pas le changer', 'password')}
        ${champ('sms.telephone_equipe', 'Téléphone de l’équipe', 'Prévenu à chaque réservation et demande')}</div>
        <div class="flex"><input class="saisie" id="tel-test" placeholder="Numéro pour un SMS d’essai" style="max-width:260px"><button class="btn btn-contour btn-petit" type="button" id="essai">Envoyer un SMS d’essai</button></div></div>
      <button class="btn btn-principal btn-large" type="submit">Enregistrer les paramètres</button></form>`;
    const f = document.getElementById('f-param');
    f.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
      try { await A.enregistrerParametres(Object.fromEntries(new FormData(f))); notifier('Paramètres enregistrés.', 'succes'); } catch (err) { afficherErreurs(f, err); }
    }); });
    document.getElementById('essai').addEventListener('click', (e) => occupe(e.currentTarget, async () => {
      try { const r = await A.testSms(document.getElementById('tel-test').value); notifier(r.statut === 'envoye' ? `SMS envoyé à ${r.telephone}.` : `Non envoyé : ${r.erreur || r.statut}`, r.statut === 'envoye' ? 'succes' : 'erreur'); } catch (err) { notifier(err.message, 'erreur'); }
    }));
  }

  async function sms() {
    const ls = await A.sms();
    contenu.innerHTML = entete('Journal des SMS') + `<div class="carte-admin tableau-wrap">${ls.length ? `<table class="tableau"><thead><tr><th>Date</th><th>Destinataire</th><th>Motif</th><th>Message</th><th>État</th></tr></thead><tbody>${ls.map((s) => `<tr><td class="petit">${dateHeure(s.created_at)}</td><td>${echapper(s.telephone)}</td><td>${echapper(s.motif)}</td><td class="petit">${echapper(s.message)}</td><td><span class="badge ${{ envoye: 'vert', echec: 'rouge', simule: 'gris' }[s.statut]}">${s.statut}</span>${s.erreur ? `<br><span class="petit texte-gris">${echapper(s.erreur)}</span>` : ''}</td></tr>`).join('')}</tbody></table>` : vide('Aucun SMS.')}</div>`;
  }

  /* ---------- Navigation ---------- */
  const VUES = { tableau, reservations, planning, flotte, clients, demandes, agences, personnel, parametres, sms };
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
