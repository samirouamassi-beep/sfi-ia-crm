# Dernière Fournée : invendus alimentaires

Les boulangeries, restaurants et autres commerces publient leurs invendus en fin de journée ; les
particuliers réservent un panier à prix réduit et le paient au retrait. France et Maroc.
Projet autonome dans le dépôt du CRM. « Dernière Fournée » est un nom provisoire.

- `mobile/` : **application iOS et Android** (Expo, React Native), pour les clients et les commerçants.
- ce dossier : **serveur** (Next.js, Prisma, Postgres). API de l'application (`src/app/api`), site web
  avec les mêmes fonctions, et administration (`/admin`, sur le site uniquement).

## Fonctionnement

1. Le commerçant inscrit son commerce (SIRET ou ICE). Un administrateur vérifie et valide.
2. Il publie un panier : prix, quantité, créneau de retrait du jour. La saisie précédente est reprise.
3. Le client trouve une offre par ville, type ou distance, réserve et reçoit un code.
4. Au retrait, il montre son code et paie. Le commerçant clique sur « Remis et payé ».

| Règle | Valeur | Où |
| --- | --- | --- |
| Paniers par client et par offre | 3 | `src/lib/listes.ts` |
| Blocage après absences | 3 en 60 jours | `src/lib/listes.ts` |
| Annulation par le client | jusqu'au début du retrait | `src/lib/paniers.ts` |
| Durée maximale d'un créneau | 6 h, peut passer minuit | `src/lib/temps.ts` |

## Démarrage local

```bash
cp .env.example .env
npm install
npx prisma migrate dev
npm run seed                    # facultatif, sur base vide : affiche les comptes de démonstration
npm run dev                     # http://localhost:3000
```

Dans un second terminal, pour l'application :

```bash
cd mobile
npm install
npx expo start                  # scanner le QR code avec l'application Expo Go
```

Le téléphone et l'ordinateur doivent être sur le même réseau Wi-Fi.
Pour devenir administrateur, créer un compte puis lancer `npm run admin -- son@adresse`.

## Tests

`npm test` (calculs, fuseaux) et `npm run test:base` (stock, concurrence, droits). Ce dernier **vide** la
base `TEST_DATABASE_URL` (par défaut `invendus_test` en local), à migrer avant.

## Mise en ligne

1. **Serveur** : base Neon dédiée (chaîne sans `-pooler`), projet Vercel avec **Root Directory**
   `invendus` et la variable `DATABASE_URL`. Les migrations s'appliquent à chaque déploiement.
2. **Comptes** : Expo, Apple Developer et Google Play Console (les deux derniers sont payants).
3. **Application** : fixer d'abord le nom et l'identifiant `com.dernierefournee.app` dans
   `mobile/app.json`, définitif une fois publié. Déclarer `EXPO_PUBLIC_API_URL` (adresse du serveur)
   dans les environnements Expo `preview` et `production`, puis depuis `mobile/` :
   `npx eas-cli build --profile preview` pour un essai, `--profile production` pour les magasins.

## À faire avant d'ouvrir au public

- Mot de passe oublié et vérification de l'email (aucun email n'est envoyé aujourd'hui).
- Limiter les créations de comptes en rafale.
- Conditions d'utilisation et politique de confidentialité, exigées par les magasins. À faire valider
  avec les règles sanitaires, l'affichage des allergènes et la protection des données (RGPD, loi 09-08).

## Pas encore fait

Notifications, photos, paiement en ligne et commission, arabe, plusieurs établissements par compte.
