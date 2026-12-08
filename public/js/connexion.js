/* Connexion, création de compte et mot de passe oublié. */
(async function () {
  const { param, afficherErreurs, effacerErreurs, occupe, notifier } = UI;
  const session = await UI.habiller('');
  // Retour seulement vers une page du site (jamais une autre adresse)
  const retour = /^[a-z0-9-]+\.html(\?[^#]*)?$/i.test(param('retour') || '') ? param('retour') : null;
  const partir = (u) => { location.href = retour && retour !== 'connexion.html' ? retour : (u.role === 'client' ? 'compte.html' : 'admin.html'); };
  if (session) return partir(session);
  const formes = { connexion: 'f-connexion', inscription: 'f-inscription', oubli: 'f-oubli' };
  const titres = { connexion: 'Bienvenue', inscription: 'Créer mon compte', oubli: 'Mot de passe oublié' };
  function vue(nom) {
    Object.entries(formes).forEach(([k, id]) => document.getElementById(id).classList.toggle('cache', k !== nom));
    document.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.vue === nom)));
    document.getElementById('titre').textContent = titres[nom];
  }
  document.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => vue(b.dataset.vue)));
  if (formes[param('vue')]) vue(param('vue'));

  const fc = document.getElementById('f-connexion');
  fc.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try { partir(await Store.connecter(fc.identifiant.value, fc.motDePasse.value)); } catch (err) { afficherErreurs(fc, err); }
  }); });
  const fi = document.getElementById('f-inscription');
  fi.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try { partir(await Store.inscrire({ prenom: fi.prenom.value, nom: fi.nom.value, telephone: fi.telephone.value, email: fi.email.value || null, entreprise: fi.entreprise.value || null, motDePasse: fi.motDePasse.value })); }
    catch (err) { afficherErreurs(fi, err); }
  }); });
  const fo = document.getElementById('f-oubli');
  let etape = 1;
  fo.addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
    try {
      effacerErreurs(fo);
      if (etape === 1) {
        const r = await Store.motDePasseOublie(fo.telephone.value);
        notifier(r.message, 'succes'); etape = 2;
        document.getElementById('o-etape2').classList.remove('cache');
        setTimeout(() => { e.submitter.textContent = 'Changer le mot de passe'; fo.code.focus(); });
      } else partir(await Store.reinitialiser({ telephone: fo.telephone.value, code: fo.code.value, motDePasse: fo.motDePasse.value }));
    } catch (err) { afficherErreurs(fo, err); }
  }); });
})();
