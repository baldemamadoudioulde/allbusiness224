# allbusiness224 — location de véhicules en Guinée

Plateforme de location de véhicules (citadines, berlines, SUV, pick-up, 4x4, minibus, prestige), avec ou sans chauffeur, à Conakry et à l'intérieur du pays. Le parcours reprend les usages des grands loueurs internationaux (recherche agence + dates, prix total affiché avant de réserver, options, tunnel en une page, gestion de la réservation par référence), adaptés à la Guinée : prix en GNF, Orange Money et MTN MoMo, chauffeur, SMS, sortie de Conakry.

Charte graphique tirée du logo : bleu `#0171B1` / `#014B7C`, rouge `#DE2D37`, or `#C9A95C` / `#8E6B3A`, marine `#0A2A44`. Titres en Montserrat, texte en Inter.

## Pages

| Page | Rôle |
|---|---|
| `index.html` | Accueil : moteur de recherche (agence de départ et de retour, dates et heures, « je conduis » / « avec chauffeur » / « intérieur du pays »), catégories avec prix de départ, engagements, offre entreprises, FAQ |
| `vehicules.html` | Résultats : véhicules disponibles sur la période avec **prix total calculé par le serveur**, filtres (catégorie, boîte, places, 4x4, prix), tris ; l'adresse reprend la recherche (partageable sur WhatsApp) |
| `vehicule.html?id=…` | Fiche : caractéristiques, équipements, conditions (âge, permis, caution, kilométrage), configuration de la location avec **devis en direct** (zone, chauffeur, options) |
| `reserver.html` | Tunnel en une page : création de compte ou connexion, conducteur (contrôle de l'âge et du permis selon la catégorie), adresse de livraison, mode de paiement avec instructions, conditions |
| `reservation.html?ref=…` | Détail : référence, étapes (enregistrée → confirmée → véhicule remis → terminée), saisie de la référence Mobile Money, annulation gratuite jusqu'à 48 h, impression |
| `compte.html` | Espace client : réservations à venir et historique, coordonnées, mot de passe |
| `suivi.html` | Gérer une réservation sans se connecter (référence + téléphone) |
| `agences.html`, `entreprises.html`, `contact.html` | Agences, offre entreprises / longue durée avec demande de devis, équipe et formulaire de contact |
| `admin.html` | Back-office (voir plus bas) |
| `conditions.html`, `confidentialite.html` | Conditions générales de location et confidentialité (**à faire relire par un juriste**) |

## Règles métier

- **Jamais deux locations du même véhicule en même temps** : garanti par une contrainte d'exclusion PostgreSQL, qui bloque aussi **2 heures de préparation** entre deux clients. Deux clients qui réservent à la même seconde : un seul passe, l'autre reçoit un message clair.
- **Prix** (`server/lib/tarifs.js`, seule source de vérité, le navigateur ne calcule rien) : journées de 24 h avec 59 minutes de tolérance ; −5 % dès 4 jours, −10 % dès 7, −15 % dès 14, −20 % dès 30 ; supplément « intérieur du pays » (+20 % par défaut) ; chauffeur et options à la journée ; livraison ; aller simple (même ville / autre ville). Montants figés dans la réservation.
- **Chauffeur** : obligatoire pour certains véhicules (minibus) et, par défaut, hors de Conakry. Avec chauffeur : ni permis ni caution.
- **Conducteur** : âge minimum et ancienneté du permis par catégorie (21 ans / 2 ans pour une citadine … 25 ans / 5 ans pour le prestige).
- Départ au plus tôt 2 h après la réservation, au plus 12 mois à l'avance, 90 jours maximum (au-delà : devis longue durée).
- **Paiement** : au comptoir, Orange Money, MTN MoMo ou virement. Pour le Mobile Money, le client indique la référence de transaction ; l'agence la vérifie (aucune API d'opérateur n'est appelée).
- **Annulation** gratuite en ligne jusqu'à 48 h avant le départ (réglable).
- **SMS** (Nimba SMS) : réservation enregistrée, confirmée, annulée ; codes de mot de passe oublié ; alerte à l'équipe pour chaque réservation ou demande.

## Back-office (`admin.html`)

Deux rôles : **agent d'agence** et **administrateur**.

- **Tableau de bord** : réservations à confirmer, paiements à vérifier, locations en cours, taux d'occupation à 30 jours, chiffre d'affaires du mois et des 6 derniers mois, départs et retours du jour et du lendemain, échéances d'assurance et de visite technique.
- **Réservations** : recherche (référence, nom, téléphone, immatriculation), filtres, fiche complète avec historique ; actions **confirmer**, **paiement reçu / introuvable / remboursé**, **remise des clés** (compteur, carburant), **retour** (compteur, carburant, **kilomètres en sus calculés automatiquement**, autres frais), **annuler** (motif envoyé par SMS), note interne.
- **Planning** de la flotte sur 14 jours.
- **Flotte** : ajout et modification des véhicules, photo (Vercel Blob public), statut (disponible, en entretien, retiré), compteur, échéances. Un agent ne peut changer que l'état, le compteur et les échéances.
- **Clients**, **demandes** (devis entreprise, contact) ; pour l'administrateur : **agences**, **personnel**, **paramètres** (coordonnées, numéros marchands Orange Money / MTN, coordonnées bancaires, tarifs des services, réglages SMS) et **journal des SMS**.

## Factures et protocoles de partenariat

- **Factures** (rubrique *Factures*) : pro forma (PF-AAAA-0001) et factures définitives (FA-AAAA-0001), numérotées sans trou par année. Lignes libres, remise, TVA (0 % par défaut, réglable), montant en lettres. Création directe ou préremplie depuis une réservation (boutons *Pro forma* / *Facture*) ou une demande.
- Une pro forma acceptée (en ligne par le client, ou marquée par l'équipe) se **convertit** en facture définitive. Une facture émise ne se modifie pas : on l'annule avec un motif et on en établit une nouvelle. Règlements partiels enregistrés, statut *Payée* au solde.
- **Protocoles** (rubrique *Partenariats*) : trois modèles (entreprise cliente, apporteur d'affaires, propriétaire de véhicules) génèrent un texte complet, modifiable librement avant envoi. Brouillon → envoyé → accepté / refusé / annulé.
- **Envoi direct** : chaque document a un lien secret `/document.html?d=…` (non indexé) à partager par WhatsApp, SMS ou e-mail depuis l'administration. Le destinataire le lit sans compte, l'imprime ou l'enregistre en PDF, et **accepte ou refuse en ligne** (nom, date, heure et IP enregistrés, équipe prévenue par SMS).
- **Export PDF direct** : bouton *Télécharger le PDF* dans l'administration et sur la page du document (`/api/documents/<jeton>/pdf`). Le PDF est généré par le serveur (pdfkit), dans la langue du document, avec montant en lettres, tampon d'état et pages numérotées.
- **Français ou anglais** : chaque document a sa langue (celle du client de la réservation par défaut). Un document en anglais s'ouvre sur `/en/document.html`, avec libellés, montant en lettres, protocole, SMS, messages de partage et formulaire d'acceptation en anglais. Changer la langue d'un protocole régénère son texte.
- Identité imprimée (raison sociale, représentant et sa fonction en anglais, RCCM, NIF), TVA, validité, échéance et conditions par défaut (FR et EN) : *Paramètres*. Faire relire les modèles de protocole par un juriste avant le premier envoi.

## Référencement (SEO) et assistants IA

- **Pages rendues par le serveur** : l'accueil, la liste des véhicules (et une page par catégorie, `vehicules.html?categorie=4x4`) et chaque fiche (`vehicule.html?id=…`) sont produites par `server/routes/pages.js` à partir des gabarits de `server/pages/`. Google, Bing et les robots des assistants IA, qui n'exécutent pas toujours le JavaScript, y lisent les vrais véhicules, prix et titres ; le script de la page prend ensuite le relais.
- **Balises** : titre et description propres à chaque page, adresse canonique, Open Graph et Twitter (image de partage `assets/og.jpg`), géolocalisation (Conakry).
- **Données structurées schema.org** : `AutoRental` (agence, adresse, horaires, zone desservie), `WebSite`, `FAQPage`, `OfferCatalog`, fil d'Ariane, `ItemList` et `Product`/`Car` avec offre en GNF par jour.
- **`/sitemap.xml`** et **`/llms.txt`** (résumé du site, de la flotte et des tarifs pour les assistants IA) sont générés depuis la base ; `robots.txt` les signale et écarte les pages privées.
- **En-tête et pied de page** écrits dans le HTML de toutes les pages (liens et coordonnées lisibles sans JavaScript). Après une modification de `server/lib/seo.js` : `npm run pages`.
- **Nom de domaine** : définir `URL_PUBLIQUE` (ex. `https://www.allbusiness224.com`) dans Vercel ; le déploiement reporte cette adresse dans les balises canoniques, le plan du site et `robots.txt`.
- **À faire par l'entreprise** : déclarer le site dans Google Search Console et Bing Webmaster Tools (envoyer `sitemap.xml`), et créer la fiche Google Business Profile de l'agence de Lambanyi avec la même adresse et le même téléphone.

## International (français / anglais)

- **Deux langues** : le français à la racine, l'anglais sous `/en/` avec les mêmes chemins (`/en/vehicules.html`, `/en/contact.html`…). Un lien **FR / EN** dans l'en-tête ouvre la même page dans l'autre langue. Un visiteur dont le navigateur n'est pas en français se voit proposer la version anglaise une fois.
- **Catalogue de traduction** : `public/js/i18n.js`, clé = texte français (comme gettext), avec des motifs pour les textes variables (nombre de jours, prix, références). Le serveur traduit le HTML envoyé (`server/lib/traduction.js`, `server/routes/anglais.js`), ce qui permet aux moteurs de recherche et aux assistants IA de lire la page anglaise sans JavaScript. Le navigateur traduit ensuite ce que les scripts ajoutent.
- **Ajouter ou corriger une traduction** : modifier `public/js/i18n.js`. Pour repérer un texte resté en français, ouvrir la page anglaise avec `?i18n=debug`, puis lancer `AB_I18N.manquants()` dans la console.
- **Référencement** : balises `hreflang` fr / en / x-default, adresse canonique propre à chaque langue, `og:locale` et données structurées en anglais. Le `sitemap.xml` liste les deux versions de chaque page, et `llms.txt` contient un résumé en anglais.
- **Devises** : le visiteur peut afficher l'équivalent indicatif des prix en euros, dollars ou francs CFA, à côté du prix en GNF. Les taux se règlent dans *Paramètres → Devises* (le franc CFA est déduit de l'euro). La location se paie toujours en GNF.
- **Téléphone** : les numéros guinéens et internationaux (`+33…`, `0044…`) sont acceptés à l'inscription et à la réservation.
- **SMS** : les SMS envoyés au client (réservation enregistrée, confirmation, annulation, code de réinitialisation) sont écrits dans la langue du site qu'il utilise. Cette langue est mémorisée sur son compte (`utilisateurs.langue`) et visible dans *Administration → Clients*, où l'équipe peut la changer à la demande du client et filtrer la liste par langue. Ainsi, les SMS envoyés depuis l'administration lui parviennent aussi dans sa langue. Les textes sont dans `server/lib/sms-textes.js`.
- **Restent en français** : l'administration, les SMS envoyés à l'équipe, et les textes saisis dans l'administration (descriptions de véhicules ajoutés, motifs d'annulation). Les catégories, les agences et la flotte d'exemple sont traduites par le catalogue.

## Application mobile et tablette

Le site s'installe comme une application (PWA) sur téléphone, tablette et ordinateur. Le même code sert le site et l'application : une mise en ligne sur Vercel met les deux à jour.

- **Android, Chrome, Edge** : bouton « Installer l'application » en bas de chaque page (et dans le menu de l'admin), ou menu du navigateur > « Installer l'application ».
- **iPhone et iPad** : dans Safari, bouton Partager > « Sur l'écran d'accueil ». Le bouton « Installer l'application » affiche ces étapes.
- Dans l'application installée : plein écran, barre d'onglets en bas sur téléphone et tablette en portrait (Accueil, Véhicules, Réservation, Contact, Compte), zones sûres de l'iPhone respectées, raccourcis sur l'icône (véhicules, suivi, compte, admin).
- Hors connexion : les pages publiques déjà vues restent consultables et une page `hors-ligne.html` s'affiche sinon. Les API, l'admin, le compte, la réservation et les documents ne sont jamais mis en cache.
- Fichiers : `public/manifest.webmanifest`, `public/sw.js` (version de cache injectée par `npm run build`), `public/hors-ligne.html`, icônes dans `public/assets/app/`.
- Applications des stores (Google Play, App Store) : projet Capacitor dans `mobile/` (Android et iOS déjà générés), voir `mobile/README.md`. Il charge le site en ligne avec `?source=app-native`, ce qui active la barre d'onglets et masque le bouton d'installation. Le dossier est exclu des déploiements Vercel (`.vercelignore`).

## Notifications push

Les clients et l'équipe reçoivent des notifications sur téléphone, tablette et ordinateur, en plus des SMS.

- **Client** (dans la langue de son appareil) : réservation confirmée ou annulée par l'agence, paiement reçu ou remboursé, clés remises, véhicule rendu, et rappels automatiques entre 24 h et 12 h avant le départ et avant le retour.
- **Équipe** (agents et administrateurs) : nouvelle réservation, annulation par le client, paiement Mobile Money à vérifier, nouvelle demande, pro forma ou protocole accepté ou refusé en ligne.
- **Activation** : carte « Notifications » dans « Mon espace », sur la page d'une réservation et dans l'administration (tableau de bord, *SMS et notifications*). Un bouton envoie une notification d'essai. À la déconnexion, l'appareil cesse de recevoir les notifications du compte.
- **Où ça marche** : Chrome, Edge, Firefox et Samsung Internet (Android, ordinateur), Safari sur Mac, et sur iPhone/iPad (iOS 16.4 et plus) une fois l'application installée sur l'écran d'accueil. Dans les applications des stores, il faut configurer Firebase (Android) et APNs (iPhone) : voir `mobile/README.md`.
- **Technique** : Web Push avec clés VAPID (variables `VAPID_PUBLIQUE` / `VAPID_PRIVEE` si définies, sinon créées automatiquement et gardées en base), FCM et APNs pour les applications natives (`server/lib/push.js`). Les appareils désinstallés sont supprimés automatiquement. Les rappels sont envoyés par une tâche planifiée Vercel privée, toutes les heures (`api/rappels.mjs`, `schedules` dans `vercel.json`).
- **Journal** : onglet *SMS et notifications* de l'administration.

## Notifications par e-mail

Le client reçoit un e-mail à chaque étape de sa réservation : récapitulatif à l'enregistrement, confirmation, annulation, paiement enregistré, remise des clés, retour, et rappels la veille du départ et du retour (même tâche planifiée que les push). L'équipe reçoit les nouvelles réservations, annulations, paiements signalés, demandes de contact et réponses aux documents, à l'adresse « E-mails reçus par l'équipe » (sinon l'e-mail de contact).

- Envoi par l'API **Resend** (`RESEND_API_KEY`). Sans clé, les e-mails sont seulement journalisés (« simulé »).
- Le client peut les désactiver dans « Mon espace » ; la langue (FR/EN) suit celle de son compte.
- Admin → Paramètres → « E-mails (Resend) » : mode test (tout est redirigé vers une adresse), expéditeur, e-mail de l'équipe, bouton d'essai. Le journal se trouve dans « SMS, e-mails, notifications ».
- L'expéditeur doit appartenir à un domaine vérifié chez Resend ; avec `onboarding@resend.dev`, Resend n'envoie qu'au propriétaire du compte.

## Performance

- Polices Inter et Montserrat hébergées sur le site (`public/fonts/`, préchargées) : plus aucune requête vers un service tiers.
- CSS et JS servis avec une empreinte de contenu (`style.css?v=…`, ajoutée par `server/outils/construire.js` au déploiement) et gardés en cache un an ; images en cache un jour.
- Le référentiel (agences, catégories, tarifs) est embarqué dans les pages rendues par le serveur : une requête de moins au chargement.
- Pages, recherche et fiches mises en cache quelques minutes sur le CDN de Vercel.

## Architecture

- **Pages** : HTML, CSS et JavaScript sans compilation (`public/`). `public/js/store.js` est le client de l'API, `public/js/ui.js` les composants communs (en-tête, pied de page, recherche, illustrations des véhicules quand la photo manque).
- **API** : Node 22 + Express 5 (`server/`), servie par une fonction Vercel (`api/index.mjs`) sous `/api/…`.
- **Base** : PostgreSQL (Neon en ligne). Schéma dans `server/migrations/`, appliqué à chaque déploiement.
- **Sécurité** : mots de passe argon2id ; session dans un cookie httpOnly (seule son empreinte est stockée) ; en-tête `X-AB224` exigé pour toute écriture (anti-CSRF) ; limitation des tentatives ; validation zod ; CSP stricte (`server/securite.js`, recopiée dans `vercel.json`) ; l'immatriculation n'est jamais publique.

## Développement local

```bash
cp .env.example .env          # puis renseigner DATABASE_URL
npm install
npm run db:migrate
npm run db:demo               # flotte, agences et comptes FICTIFS de démonstration
npm run dev                   # http://localhost:8080
```

Comptes de démonstration (mot de passe `Demo2026!`) : administrateur `620 00 00 01`, agent `620 00 00 02`, clients `620 11 22 33` et `655 44 33 22`.

Tests (base dédiée, effacée à chaque lancement) :

```bash
echo 'DATABASE_URL=postgres://postgres:postgres@localhost:5432/ab224_test' > .env.test
npm test
```

## Mise en ligne sur Vercel

1. Créer un projet Vercel relié à ce dépôt (Root Directory : la racine du dépôt).
2. Ajouter une base **Neon** (Marketplace Vercel) : `DATABASE_URL` est renseignée automatiquement. Si la base est partagée avec une autre application, définir `AB_BASE_NOM=allbusiness224` : une base dédiée est créée au déploiement.
3. Ajouter un store **Vercel Blob** (photos des véhicules).
4. Définir `ADMIN_TELEPHONE` et `ADMIN_MOT_DE_PASSE_INITIAL` : le premier administrateur est créé au déploiement. Changer ce mot de passe après la première connexion. Un second administrateur peut être créé de la même façon avec `ADMIN2_TELEPHONE`, `ADMIN2_MOT_DE_PASSE_INITIAL` (et `ADMIN2_PRENOM`, `ADMIN2_NOM`, `ADMIN2_EMAIL`) ; les comptes suivants se créent dans Administration › Personnel.
5. Après le déploiement, dans l'administration : renseigner les agences, la flotte (avec photos), les numéros marchands Orange Money / MTN et les identifiants Nimba SMS.

Le jeu de démonstration n'est **jamais** chargé en production : la flotte réelle se saisit dans l'administration.

Pour présenter le site avant d'avoir saisi la vraie flotte, `AB_FLOTTE_DEMO=1` ajoute au déploiement 18 véhicules d'exemple à l'agence de Lambanyi (sans comptes ni réservations). Le chargement n'a lieu qu'une fois : les véhicules supprimés ensuite dans l'administration ne reviennent pas. Leurs photos (`public/assets/flotte/`) sont des illustrations générées par IA, pas des photos des vrais véhicules : remplacez-les depuis l’administration ; une photo déjà mise n’est jamais écrasée.
