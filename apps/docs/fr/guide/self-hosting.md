---
description: Comment héberger votre propre copie d’AnalyticsTrend, gratuite et open source sous AGPL-3.0, avec Docker Compose sur votre serveur et votre domaine, de l’installation aux mises à jour.
source: efae7c158eb1e28c
---

# Auto-hébergement

AnalyticsTrend est open source sous la [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE),
et vous pouvez héberger votre propre copie gratuitement, sur votre serveur et votre domaine. Une
copie auto-hébergée a toutes les fonctionnalités, sans formule, sans limite mensuelle et sans facturation,
et elle n’envoie jamais rien à analyticstrend.com.

Ce guide va d’un serveur vide à votre premier événement compté, puis couvre l’e-mail, votre
propre logo, les sauvegardes et les mises à jour.

## Ce qu’il vous faut {#what-you-need}

- Un serveur avec **Docker Engine**, l’extension **Docker Compose** et **git**.
- Un **domaine** ou sous-domaine, comme `analytics.example.org`, dont le DNS pointe vers le serveur.
- Les ports **80** et **443** ouverts sur Internet. Caddy, fourni avec la copie, obtient et
  renouvelle lui-même le certificat HTTPS de votre domaine. Les visiteurs l’atteignent
  directement : un équilibreur de charge ou un CDN placé devant ferait partager à tous les
  visiteurs l’adresse de ce proxy, et avec elle la localisation et la part du débit par adresse.
- Un **compte SMTP** pour l’e-mail, chez n’importe quel fournisseur. Vous pouvez commencer sans ;
  voir [E-mail](#email).

## Installer {#install}

Clonez une version publiée et créez votre fichier de réglages à partir de l’exemple :

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env
```

## Configurer {#configure}

Ouvrez `.env` et remplissez-le. Générez chacune des deux clés avec cette commande, une fois pour
chacune :

```bash
openssl rand -hex 32
```

Ces réglages sont obligatoires. Sans eux, la copie ne démarre pas et indique lequel manque.

| Réglage | Ce que c’est |
| --- | --- |
| `SESSION_SECRET` | La clé qui scelle les sessions de connexion : 64 caractères hexadécimaux issus de la commande ci-dessus. La changer déconnecte tout le monde. |
| `TWO_FACTOR_KEY` | La clé qui scelle le secret d’authentification de chaque identifiant, générée de la même façon et différente de `SESSION_SECRET`. Définissez-la une fois : la changer annule l’application d’authentification de chaque identifiant. |
| `DOMAIN` | Votre domaine, comme `analytics.example.org`. Caddy le sert en HTTPS. |
| `APP_URL` | L’adresse à laquelle on ouvre votre copie, comme `https://analytics.example.org`. |
| `MAIL_FROM` | L’expéditeur des e-mails de votre copie, sur un domaine à vous, comme `Analytics <no-reply@example.org>`. |
| `ORGANISATION_NAME` | L’organisation qui fait tourner cette copie, nommée sur ses pages et dans ses e-mails. |
| `ACCEPT_TERMS` | `yes`, une fois que vous avez lu et accepté les [conditions d’auto-hébergement](https://analyticstrend.com/fr/self-hosting-terms). |

Ceux-ci sont facultatifs :

| Réglage | Ce que c’est |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | L’utilisateur, le mot de passe et le nom de la base de données. La base n’est joignable que depuis la copie, mais choisissez votre propre mot de passe. |
| `SMTP_URL` | Votre fournisseur d’e-mail, comme `smtp://user:password@smtp.example.org:587`. Voir [E-mail](#email). |
| `TERMS_URL`, `PRIVACY_URL` | Vos propres conditions et politique de confidentialité, liées depuis la page d’inscription. Définissez les deux ou aucune. Sans elles, la page d’inscription indique que votre organisation est responsable des données. |
| `BRAND_LOGO`, `BRAND_LOGO_DARK`, `BRAND_COLOUR` | Votre logo et votre couleur principale. Voir [Votre marque](#branding). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Un client OAuth à vous dans Google Cloud, pour que les projets puissent [importer depuis Google Analytics](/fr/guide/import). Son adresse de redirection est votre `APP_URL` suivie de `/import/google`. Sans eux, l’import Google n’est pas proposé ; les imports Plausible et Fathom fonctionnent dans tous les cas. |
| `EDITION`, `DEMO` | Laissez-les vides. Le fichier Compose auto-hébergé fait toujours tourner une copie auto-hébergée, et la démo est pour analyticstrend.com. |

## Démarrer {#start}

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

Le premier démarrage construit les images, ce qui prend quelques minutes. La base de données,
l’API, le tableau de bord et Caddy tournent ensuite en arrière-plan et redémarrent avec le
serveur.

## La première connexion {#first-sign-in}

À son premier démarrage, l’API écrit un code de configuration dans son journal. Trouvez-le avec :

```bash
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

La ligne donne l’adresse de votre page d’inscription et un code qui commence par `SETUP-`.
Ouvrez cette adresse, inscrivez-vous avec le
code, et configurez la connexion à deux facteurs, que chaque identifiant a.

Ce premier identifiant est l’**opérateur** de votre copie : Admin de son premier compte, et le
seul à pouvoir ouvrir les pages d’opérateur à `/admin`. Dès qu’il existe, le code de
configuration est utilisé et l’inscription se ferme. Tous les autres rejoignent sur invitation.

Créez ensuite un projet, ajoutez l’extrait que le tableau de bord vous donne à votre site ou à
votre extension, et regardez les premiers événements arriver dans **Rapports**.

## Inviter des personnes {#inviting}

Dans **Compte → Membres**, choisissez **Inviter quelqu’un**, saisissez l’adresse et choisissez un
rôle. L’invitation part par e-mail, et son lien vous est aussi montré une fois, pour le copier et
l’envoyer vous-même si l’e-mail n’est pas encore configuré.
[Membres et rôles](/fr/guide/members-and-roles) explique ce que chaque rôle peut faire.

## Votre marque {#branding}

Votre copie peut afficher votre logo et votre couleur à la place de ceux d’AnalyticsTrend :

1. Placez vos fichiers de logo dans le dossier `brand`, à côté de `.env` : SVG, PNG ou WebP.
2. Nommez-les dans `.env` par `/brand/` suivi du nom du fichier, par exemple
   `BRAND_LOGO=/brand/logo.svg`, et `BRAND_LOGO_DARK=/brand/logo-dark.svg` pour le mode sombre.
   Sans logo sombre, le même sert dans les deux modes.
3. Réglez `BRAND_COLOUR` sur votre couleur principale, comme `#0a7d4f`. Dans un thème, clair ou
   sombre, où elle rendrait le texte difficile à lire, les couleurs d’AnalyticsTrend sont
   utilisées à la place, et le journal de l’API le signale.
4. Appliquez le changement :

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

Les logos ne sont que des fichiers : le tableau de bord ne charge des images que depuis lui-même.
Une copie qui garde le nom AnalyticsTrend garde sa ligne « Powered by AnalyticsTrend » ;
[la politique sur le nom et le logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md)
indique quand une copie peut garder ce nom.

## E-mail {#email}

Votre copie envoie des e-mails pour les invitations, les réinitialisations de mot de passe, les
confirmations, les réinitialisations de la double authentification et les rapports
hebdomadaires. Réglez `SMTP_URL` sur l’adresse de votre fournisseur, avec le port 587, ou
`smtps://` et le port 465 :

```text
SMTP_URL=smtp://user:password@smtp.example.org:587
```

Envoyez depuis votre propre domaine dans `MAIL_FROM`, et configurez les enregistrements SPF et
DKIM de ce domaine comme votre fournisseur le demande, pour que l’e-mail ne soit pas classé comme
spam.

Sans `SMTP_URL`, aucun e-mail n’est envoyé, et vous pouvez quand même inviter : copiez le lien
de chaque invitation quand il est montré. Le journal de l’API nomme chacun, sans son lien :
aucun lien de connexion ne reste donc dans un journal. Pour connecter quelqu’un, vous-même par
exemple après un mot de passe perdu, créez un lien valable une heure avec :

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
```

## Assistants IA {#ai-assistants}

Votre copie a son propre serveur MCP, à votre `APP_URL` suivie de `/mcp`, comme
`https://analytics.example.org/mcp`. [Connecter un assistant IA](/fr/guide/connect-ai) fonctionne
de la même façon avec cette adresse à la place de celle d’analyticstrend.com.

## Sauvegardes {#backups}

Tout ce que votre copie compte est dans sa base de données. Sauvegardez-la régulièrement, et
avant chaque mise à jour :

```bash
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > analytics-backup.sql
```

Gardez aussi une copie de `.env` en lieu sûr : sans son `TWO_FACTOR_KEY`, personne ne peut se
connecter avec son application d’authentification, et sans son `SESSION_SECRET`, tout le monde
est déconnecté. Gardez le dossier `brand` si vous en avez un.

Pour restaurer une sauvegarde, démarrez seule la base de données d’une nouvelle copie, restaurez-y
la sauvegarde, puis démarrez le reste :

```bash
docker compose -f docker-compose.selfhost.yml up -d postgres
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < analytics-backup.sql
docker compose -f docker-compose.selfhost.yml up -d --build
```

## Mettre à jour {#upgrading}

Les nouvelles versions sont des versions publiées et étiquetées sur
[GitHub](https://github.com/deasil-org/analytics-trend/releases), chacune avec des notes sur ce
qui a changé. Pour mettre à jour, sauvegardez d’abord, puis récupérez la version et reconstruisez :

```bash
git fetch --tags
git checkout v1.0.1
docker compose -f docker-compose.selfhost.yml up -d --build
```

Mettez la version vers laquelle vous passez à la place de `v1.0.1`. L’API met la base de
données à jour d’elle-même au démarrage. Les correctifs de sécurité vont dans la dernière
version : restez-y.

## Les conditions {#terms}

Deux ensembles de conditions s’appliquent à une copie auto-hébergée :

- **Le code** est sous licence [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE).
  Vous pouvez le faire tourner, le modifier et le partager. Si vous le modifiez et laissez
  d’autres personnes l’utiliser par le réseau, proposez-leur aussi votre code source modifié.
- **Le faire tourner** relève des [conditions d’auto-hébergement](https://analyticstrend.com/fr/self-hosting-terms),
  que vous acceptez avec `ACCEPT_TERMS=yes`. Vous faites tourner votre copie et êtes responsable
  des données qu’elle contient, du droit de la vie privée qui s’y applique, de sa sécurité et de
  ses sauvegardes. Deasil n’en reçoit rien.

Le nom et le logo AnalyticsTrend relèvent de
[la politique sur le nom et le logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md).

## Ce qu’une copie ne fait jamais {#what-it-never-does}

- Elle n’envoie jamais rien à analyticstrend.com, ni à personne d’autre que le fournisseur
  d’e-mail que vous choisissez. La construction des images télécharge une fois la base de
  localisation et les listes de référents ; la copie en marche ne récupère rien.
- Elle n’a ni formule, ni limite mensuelle, ni facturation. Les garde-fous restent, comme sur le
  service hébergé : 50 événements par seconde par projet et 200 noms d’événement, par exemple.
- Elle tient chaque [engagement de confidentialité](/fr/guide/what-is-analyticstrend) du service
  hébergé : aucun cookie sur les personnes mesurées, aucune empreinte, et l’adresse IP jetée une
  fois qu’elle a donné un pays et une région.
