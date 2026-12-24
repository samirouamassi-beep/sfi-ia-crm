# ERP PME

ERP multi-sociétés pour PME, au Maroc et en France. Application autonome (son `package.json`, sa
base, son déploiement), dans le même dépôt que le CRM et Pilotis. Nom affiché : `NEXT_PUBLIC_APP_NAME`.

## Ce qui existe : socle, ventes et facturation

- **Sociétés et accès** : un compte peut appartenir à plusieurs sociétés et passer de l'une à
  l'autre. Quatre rôles (Administrateur, Commercial, Comptable, Lecture). Invitation par lien.
- **Clients et articles**, avec contrôle de forme des ICE, SIREN, SIRET et n° de TVA.
- **Devis → commande → facture → avoir** : acomptes en %, facture de solde qui les déduit, PDF.
- **Règlements** partiels ou totaux, remboursement après avoir, **relances** par ancienneté.
- **Tableau de bord** et **exports CSV** (journal des ventes, encaissements).

| | Maroc | France |
| --- | --- | --- |
| Devise | MAD | EUR |
| TVA proposée | 20, 10, 0 % | 20, 10, 5,5, 2,1, 0 % |
| Obligatoire pour facturer | ICE, IF, RC ; ICE du client professionnel | SIRET, n° TVA ; SIREN du client professionnel |
| Sur la facture | montant en toutes lettres, pénalités (loi 69-21) | nature de l'opération, escompte, pénalités, indemnité de 40 € |

Ces règles (taux, mentions, délais) sont à **faire valider par un expert-comptable de chaque pays**
avant toute facture réelle.

## Pas encore fait

- **France : facturation électronique** (Factur-X et transmission par plateforme agréée). Le PDF
  produit ici n'en tient pas lieu.
- Export FEC, comptabilité, déclarations de TVA, droit de timbre sur les espèces (Maroc).
- Achats, stocks, RH, trésorerie, reprise du CRM et de Pilotis.
- Une seule devise par société. Pas d'envoi d'email : relances via la messagerie, invitations par
  lien à transmettre. Pas de réinitialisation de mot de passe.
- PDF en caractères latins uniquement : un nom en arabe s'y affiche « ? ».

## Règles à connaître avant de modifier le code

- **Cloisonnement** (`src/lib/db.ts`) : `basePour(societeId)` ajoute le filtre de société à chaque
  requête. Le SQL brut doit le porter lui-même. Les clés étrangères `(societeId, id)` empêchent
  tout lien entre deux sociétés. Un nouveau modèle métier s'ajoute à `MODELES_CLOISONNES`.
- **Inaltérabilité** : des triggers interdisent de modifier ou supprimer une facture ou un avoir
  validé. Une migration qui ajoute une colonne à `Document` avec une valeur par défaut passe ;
  un `UPDATE` sur des factures validées échoue.
- **Numérotation** continue par société, type et année, attribuée à la validation, dans la même
  transaction.
- **Montants** en centimes entiers (`src/lib/calculs.ts`), TVA calculée par taux sur le total.
- **Droits** : chaque fonction de `src/lib/ventes.ts` et `src/lib/comptes.ts` les vérifie.

## Démarrage local

```bash
cp .env.example .env   # puis INSCRIPTION_OUVERTE="true"
npm install
npx prisma migrate dev
npm run seed           # facultatif : deux sociétés de démonstration, sur base vide
npm run dev
```

Le seed affiche l'email et un mot de passe aléatoire (`DEMO_MOT_DE_PASSE` pour le choisir).

## Tests

```bash
npm test               # calculs, montant en lettres, identifiants, droits
npm run test:base      # cycle complet, cloisonnement, concurrence
```

`test:base` utilise `TEST_DATABASE_URL` (par défaut `erp_test` en local), **la vide**, et exige que
son nom contienne « test ». Y appliquer d'abord les migrations :
`DATABASE_URL="<base de test>" npx prisma migrate deploy`.

## Mise en ligne (Neon + Vercel)

1. Créer une base Neon **dédiée** et copier la chaîne de connexion **sans `-pooler`**.
2. Projet Vercel sur ce dépôt, **Root Directory** : `erp`. Variables : `DATABASE_URL`,
   `INSCRIPTION_OUVERTE="true"`. Les migrations s'appliquent à chaque déploiement.
3. Créer sa société sur `/inscription`, puis passer `INSCRIPTION_OUVERTE` à `false` et redéployer :
   sinon n'importe qui peut créer une société.
