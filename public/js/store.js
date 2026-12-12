/* Client de l'API allbusiness224 (/api/…).
   La session est un cookie httpOnly que ce script ne peut pas lire. */
(function () {
  let session = null;
  let referentiel = null;

  class ErreurApi extends Error {
    constructor(message, statut, champs) { super(message); this.statut = statut; this.champs = champs || {}; }
  }

  async function appel(methode, chemin, corps) {
    const options = { method: methode, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (methode !== 'GET') {
      options.headers['X-AB224'] = '1';   // exigé par le serveur pour toute écriture (anti-CSRF)
      options.headers['X-AB224-Langue'] = document.documentElement.lang === 'en' ? 'en' : 'fr';   // langue des SMS envoyés au client
    }
    if (corps instanceof FormData) options.body = corps;
    else if (corps !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(corps); }
    let res;
    try { res = await fetch('/api' + chemin, options); }
    catch (e) { throw new ErreurApi('Connexion impossible. Vérifiez votre connexion internet et réessayez.', 0); }
    let donnees = null;
    try { donnees = await res.json(); } catch (e) { /* réponse vide */ }
    if (!res.ok) throw new ErreurApi((donnees && donnees.erreur) || 'Une erreur est survenue. Réessayez.', res.status, donnees && donnees.champs);
    return donnees;
  }
  const get = (c) => appel('GET', c);
  const post = (c, b) => appel('POST', c, b ?? {});
  const patch = (c, b) => appel('PATCH', c, b);
  const put = (c, b) => appel('PUT', c, b);
  const del = (c, b) => appel('DELETE', c, b);
  const qs = (f) => {
    const p = new URLSearchParams();
    Object.entries(f || {}).forEach(([k, v]) => { if (Array.isArray(v) ? v.length : (v !== undefined && v !== null && v !== '')) p.set(k, Array.isArray(v) ? v.join(',') : v); });
    const s = p.toString();
    return s ? '?' + s : '';
  };
  const enc = encodeURIComponent;

  window.Store = {
    ErreurApi, qs,
    /* ---- Session ---- */
    async chargerSession() { try { session = (await get('/auth/moi')).utilisateur; } catch (e) { session = null; } return session; },
    session: () => session,
    async connecter(identifiant, motDePasse) { session = (await post('/auth/connexion', { identifiant, motDePasse })).utilisateur; return session; },
    async inscrire(u) { session = (await post('/auth/inscription', u)).utilisateur; return session; },
    async deconnecter() {
      // Cet appareil ne doit plus recevoir les notifications du compte qui se déconnecte
      try { if (window.UI && UI.push) await UI.push.oublier(); } catch (e) { /* sans effet sur la déconnexion */ }
      await post('/auth/deconnexion'); session = null;
    },
    /* ---- Notifications push ---- */
    push: {
      cle: () => get('/push/cle'),
      etat: () => get('/push/etat'),
      abonner: (d) => post('/push/abonnements', d),
      desabonner: (adresse) => del('/push/abonnements', { adresse }),
      essai: () => post('/push/essai'),
    },
    motDePasseOublie: (telephone) => post('/auth/mot-de-passe-oublie', { telephone }),
    async reinitialiser(d) { session = (await post('/auth/reinitialiser', d)).utilisateur; return session; },
    changerMotDePasse: (actuel, nouveau) => post('/auth/mot-de-passe', { actuel, nouveau }),
    async majProfil(d) { session = (await patch('/auth/profil', d)).utilisateur; return session; },

    /* ---- Public ---- */
    async referentiel() {
      // Les pages rendues par le serveur embarquent le référentiel : pas de requête supplémentaire au chargement
      if (!referentiel) {
        const embarque = document.getElementById('ab224-referentiel');
        try { referentiel = embarque ? JSON.parse(embarque.textContent) : null; } catch (e) { referentiel = null; }
      }
      referentiel ??= await get('/referentiel');
      return referentiel;
    },
    async contact() { return (await get('/contact')).contact; },
    async vehicules(filtres) { return (await get('/vehicules' + qs(filtres))).vehicules; },
    vehicule: (id) => get('/vehicules/' + enc(id)),
    devis: (d) => post('/devis', d),
    suivi: (reference, telephone) => get('/suivi' + qs({ reference, telephone })),
    envoyerDemande: (d) => post('/demandes', d),

    /* ---- Réservations du client ---- */
    reserver: (d) => post('/reservations', d),
    async mesReservations() { return (await get('/reservations')).reservations; },
    reservation: (ref) => get('/reservations/' + enc(ref)),
    annuler: (ref, motif) => post('/reservations/' + enc(ref) + '/annuler', { motif }),
    signalerPaiement: (ref, mode, reference) => post('/reservations/' + enc(ref) + '/paiement', { mode, reference }),

    /* ---- Administration ---- */
    admin: {
      tableau: () => get('/admin/tableau'),
      async reservations(f) { return (await get('/admin/reservations' + qs(f))).reservations; },
      reservation: (id) => get('/admin/reservations/' + enc(id)),
      confirmer: (id) => post('/admin/reservations/' + enc(id) + '/confirmer'),
      paiement: (id, d) => post('/admin/reservations/' + enc(id) + '/paiement', d),
      remise: (id, d) => post('/admin/reservations/' + enc(id) + '/remise', d),
      retour: (id, d) => post('/admin/reservations/' + enc(id) + '/retour', d),
      annuler: (id, motif) => post('/admin/reservations/' + enc(id) + '/annuler', { motif }),
      note: (id, note) => patch('/admin/reservations/' + enc(id) + '/note', { note }),
      planning: (debut, jours) => get('/admin/planning' + qs({ debut, jours })),
      async vehicules() { return (await get('/admin/vehicules')).vehicules; },
      creerVehicule: (d) => post('/admin/vehicules', d),
      majVehicule: (id, d) => patch('/admin/vehicules/' + enc(id), d),
      vehiculeUne: (id, aLaUne) => put('/admin/vehicules/' + enc(id) + '/une', { aLaUne }),
      photoVehicule: (id, fichier) => { const f = new FormData(); f.append('photo', fichier); return appel('POST', '/admin/vehicules/' + enc(id) + '/photo', f); },
      async agences() { return (await get('/admin/agences')).agences; },
      enregistrerAgence: (id, d) => put('/admin/agences/' + enc(id), d),
      async clients(q, langue) { return (await get('/admin/clients' + qs({ q, langue }))).clients; },
      langueClient: (id, langue) => patch('/admin/clients/' + enc(id) + '/langue', { langue }),
      async personnel() { return (await get('/admin/personnel')).personnel; },
      creerPersonnel: (d) => post('/admin/personnel', d),
      majUtilisateur: (id, d) => patch('/admin/utilisateurs/' + enc(id), d),
      async demandes() { return (await get('/admin/demandes')).demandes; },
      traiterDemande: (id, traitee) => patch('/admin/demandes/' + enc(id), { traitee }),
      async parametres() { return (await get('/admin/parametres')).parametres; },
      enregistrerParametres: (d) => put('/admin/parametres', d),
      async sms() { return (await get('/admin/sms')).sms; },
      push: () => get('/admin/push'),
      emails: () => get('/admin/emails'),
      essaiEmail: (email) => post('/admin/emails/essai', { email }),
      testSms: (telephone) => post('/admin/sms/test', { telephone }),
      /* Factures pro forma et définitives */
      factures: (type, q) => get('/admin/factures' + qs({ type, q })),
      facture: (id) => get('/admin/factures/' + enc(id)),
      reglagesDocuments: () => get('/admin/documents/reglages'),
      creerFacture: (d) => post('/admin/factures', d),
      majFacture: (id, d) => put('/admin/factures/' + enc(id), d),
      statutFacture: (id, statut) => post('/admin/factures/' + enc(id) + '/statut', { statut }),
      convertirFacture: (id) => post('/admin/factures/' + enc(id) + '/convertir'),
      paiementFacture: (id, d) => post('/admin/factures/' + enc(id) + '/paiement', d),
      annulerFacture: (id, motif) => post('/admin/factures/' + enc(id) + '/annuler', { motif }),
      /* Protocoles de partenariat */
      async protocoles() { return (await get('/admin/protocoles')).protocoles; },
      protocole: (id) => get('/admin/protocoles/' + enc(id)),
      creerProtocole: (d) => post('/admin/protocoles', d),
      majProtocole: (id, d) => put('/admin/protocoles/' + enc(id), d),
      envoyerProtocole: (id) => post('/admin/protocoles/' + enc(id) + '/envoyer'),
      statutProtocole: (id, statut) => post('/admin/protocoles/' + enc(id) + '/statut', { statut }),
      smsDocument: (genre, id, telephone) => post('/admin/documents/' + enc(genre) + '/' + enc(id) + '/sms', { telephone: telephone || null }),
    },

    /* ---- Documents partagés par lien (factures, protocoles) ---- */
    document: (jeton) => get('/documents/' + enc(jeton)),
    repondreDocument: (jeton, d) => post('/documents/' + enc(jeton) + '/reponse', d),
  };
})();
