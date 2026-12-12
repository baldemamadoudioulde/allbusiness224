# allbusiness224 — applications Android et iOS

Projet [Capacitor](https://capacitorjs.com) qui emballe le site **https://allbusiness224.vercel.app** dans une application native pour Google Play et l'App Store.

L'application charge le site en ligne : chaque mise en ligne sur Vercel met l'application à jour, sans nouvelle publication sur les stores. Seuls les changements natifs (icône, nom, plugins, version) demandent de recompiler.

- Identifiant : `com.allbusiness224.app`
- Nom affiché : `allbusiness224`
- `www/index.html` : page affichée si le téléphone n'a pas de connexion au lancement.
- `assets/` : icône (1024 px) et écran de démarrage (2732 px) sources. Après modification : `npm run icones`.

## Prérequis

- Node.js 24 ou plus récent (exigé par Capacitor 9)
- Android : [Android Studio](https://developer.android.com/studio) (JDK 21 inclus)
- iOS : un Mac avec Xcode 26 ou plus récent
- Comptes développeur : Google Play Console (25 $ une fois) et Apple Developer Program (99 $ par an)

```bash
cd mobile
npm install
npx cap sync
```

## Android (Google Play)

1. `npx cap open android` ouvre le projet dans Android Studio.
2. Pour essayer : brancher un téléphone (débogage USB activé) ou lancer un émulateur, puis bouton ▶ Run.
3. Pour publier : *Build > Generate Signed App Bundle or APK > Android App Bundle*, créer une clé de signature (à conserver précieusement : elle sert à toutes les mises à jour), puis envoyer le fichier `.aab` dans la Google Play Console.
4. Avant chaque nouvelle publication, augmenter `versionCode` et `versionName` dans `android/app/build.gradle`.

## iOS (App Store)

1. Sur un Mac : `npx cap open ios` ouvre le projet dans Xcode.
2. Onglet *Signing & Capabilities* : choisir l'équipe Apple Developer.
3. Pour essayer : choisir un iPhone ou un simulateur, puis ▶.
4. Pour publier : *Product > Archive*, puis *Distribute App > App Store Connect*, et compléter la fiche dans App Store Connect.

### Attention à la règle 4.2 d'Apple

Apple peut refuser une application qui n'est « qu'un site web dans une coque ». Pour mettre toutes les chances de son côté, ajouter des fonctions natives avant la soumission, par exemple :

- notifications push de réservation : déjà intégrées (voir plus haut) ;
- partage natif des factures et des confirmations avec `@capacitor/share` ;
- ouverture des PDF dans la visionneuse du téléphone avec `@capacitor/filesystem` ;
- géolocalisation de l'agence la plus proche avec `@capacitor/geolocation`.

Google Play est beaucoup moins strict sur ce point.

## Notifications push (réservations)

Le plugin `@capacitor/push-notifications` est installé. Le client active les notifications depuis « Mon espace » ou la page de sa réservation, et l'équipe depuis l'administration. Il reste à relier les services de Google et d'Apple :

### Android (Firebase Cloud Messaging)

1. Dans la [console Firebase](https://console.firebase.google.com), créer un projet, puis ajouter une application Android avec l'identifiant `com.allbusiness224.app`.
2. Télécharger `google-services.json` et le placer dans `mobile/android/app/`.
3. Dans Firebase : *Paramètres du projet > Comptes de service > Générer une nouvelle clé privée*. Copier tout le contenu du fichier JSON obtenu dans la variable d'environnement Vercel **`FCM_COMPTE_SERVICE`** (Production), puis redéployer.

### iPhone et iPad (Apple Push Notification service)

1. Dans Xcode, onglet *Signing & Capabilities* : *+ Capability > Push Notifications*.
2. Sur [developer.apple.com](https://developer.apple.com/account/resources/authkeys/list) : *Keys > +*, cocher *Apple Push Notifications service (APNs)*, télécharger le fichier `.p8` (une seule fois possible).
3. Variables d'environnement Vercel (Production), puis redéployer :
   - **`APNS_CLE`** : tout le contenu du fichier `.p8` (lignes `-----BEGIN PRIVATE KEY-----` comprises) ;
   - **`APNS_CLE_ID`** : l'identifiant de la clé (10 caractères) ;
   - **`APNS_EQUIPE_ID`** : l'identifiant d'équipe Apple (Team ID, 10 caractères) ;
   - **`APNS_SANDBOX`** = `1` seulement pour essayer une version installée depuis Xcode (à retirer pour l'App Store et TestFlight).

L'onglet *SMS et notifications* de l'administration indique les canaux actifs et le résultat de chaque envoi.

## Fiche des stores (à préparer)

- Icône 512 × 512 (Google) et 1024 × 1024 (Apple) : `assets/icon.png`
- Captures d'écran téléphone et tablette (7" et 10" pour Google, iPhone 6,7" et iPad 13" pour Apple)
- Description courte et longue en français et en anglais
- Lien vers la politique de confidentialité : https://allbusiness224.vercel.app/confidentialite.html
- Adresse e-mail et téléphone de contact
