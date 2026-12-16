---
description: Comment connecter un assistant IA à AnalyticsTrend par MCP, en un clic pour Grok Build (anciennement Cursor) et VS Code, en vous connectant depuis Claude, ChatGPT ou Gemini, ou avec un jeton d’accès personnel.
source: 878574684f6f0332
---

# Connecter un assistant IA

AnalyticsTrend a un serveur MCP : un assistant IA qui parle le Model Context Protocol peut donc
lire vos rapports et, si vous le lui permettez, créer des projets et configurer des objectifs et
des entonnoirs. Demandez-lui « quelles sources ont le mieux converti le mois dernier ? » et il lit
les mêmes chiffres que ceux du tableau de bord.

Il se connecte en **vous identifiant**, dans Claude, ChatGPT, Gemini, Grok Build (anciennement Cursor), VS Code et les
autres clients qui le proposent, ou avec un **jeton d’accès personnel** dans les clients qui lisent
un fichier de configuration. Dans les deux cas, il est à vous, dans un compte, et dure 6 mois au
plus.

## Avant de commencer {#before-you-start}

**Un Admin vous y autorise.** Dans **Compte → Membres**, un Admin active les jetons d’accès pour
vous. Les Admins peuvent toujours les utiliser. Une connexion faite en vous connectant compte
comme un jeton d’accès : la même règle s’applique.

## Ajouter en un clic {#one-click}

- [Ajouter à Grok Build](cursor://anysphere.cursor-deeplink/mcp/install?name=analyticstrend&config=eyJ1cmwiOiJodHRwczovL2FuYWx5dGljc3RyZW5kLmNvbS9tY3AifQ%3D%3D) (anciennement Cursor)
- [Ajouter à VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=analyticstrend&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fanalyticstrend.com%2Fmcp%22%7D)

Le lien ouvre l’application, qui montre le serveur qu’elle va ajouter : `https://analyticstrend.com/mcp`, et rien
d’autre. Confirmez, et l’application vous envoie sur AnalyticsTrend pour vous connecter et choisir
le compte, l’accès et la durée, comme [ci-dessous](#sign-in). Aucun jeton à copier.

## Se connecter depuis Claude, ChatGPT ou Gemini {#sign-in}

Ajoutez AnalyticsTrend comme connecteur personnalisé, avec cette adresse :

```text
https://analyticstrend.com/mcp
```

L’assistant ouvre AnalyticsTrend dans votre navigateur. Connectez-vous comme d’habitude, puis
choisissez :

- **Le compte** qu’il peut lire, si vous appartenez à plusieurs comptes.
- **L’accès :** « Lire les rapports » ou, pour les membres Écriture et Admin, « Lire les rapports,
  créer des projets, et créer et modifier des objectifs et des entonnoirs ».
- **La durée de la connexion :** 1 semaine, 2 semaines, 1 mois (choisi pour vous) ou 6 mois.

La page affiche le nom de l’application et l’adresse vers laquelle elle vous renverra.
Vérifiez-les avant de cliquer sur **Autoriser** : une application qui tourne sur votre propre
ordinateur peut prétendre porter n’importe quel nom. Après **Autoriser**, l’assistant est connecté.
Aucun jeton à copier.

### Claude {#claude}

Vérifié dans la documentation de Claude le 9 décembre 2026. Toutes les offres peuvent en ajouter
un, Free compris (un connecteur personnalisé avec Free).

1. Ouvrez **Customize → Connectors**.
2. Cliquez sur **+ Add**, puis sur **Add custom connector**.
3. Saisissez `https://analyticstrend.com/mcp` comme URL du serveur et cliquez sur **Continue**. Gardez la
   connexion que Claude détecte, OAuth.
4. Cliquez sur **Connect**, connectez-vous à AnalyticsTrend, choisissez le compte, l’accès et la
   durée, puis cliquez sur **Autoriser**.

Avec une offre Team ou Enterprise, un Owner ajoute d’abord le connecteur dans **Organization
settings → Connectors**, puis chaque membre se connecte avec sa propre identité. Dans une
conversation, le bouton **+** puis **Connectors** l’active ou le désactive.

### ChatGPT {#chatgpt}

Vérifié dans la documentation d’OpenAI le 9 décembre 2026. OpenAI propose les serveurs MCP
personnalisés dans ChatGPT sur le web, pas dans ses applications mobiles, et son aide cite les
espaces de travail Business, Enterprise et Edu ; dans un espace Business, seuls les admins et les
propriétaires peuvent en ajouter un.

1. Ouvrez **Plugins** (chatgpt.com/plugins) et cliquez sur le bouton plus.
2. Choisissez **Add custom MCP server**.
3. Donnez-lui un nom et saisissez `https://analyticstrend.com/mcp` comme **Server URL**.
4. Choisissez **OAuth** comme authentification et acceptez l’avertissement avec **I understand and
   want to continue**.
5. Sélectionnez **Create as a plugin**, installez-le et connectez-vous à AnalyticsTrend quand on
   vous le demande : choisissez le compte, l’accès et la durée, puis cliquez sur **Autoriser**.

Les menus d’OpenAI et les offres qui proposent des serveurs personnalisés changent souvent. Si un
nom ne correspond pas à ce que vous voyez, cherchez la même étape dans son
[guide des serveurs MCP personnalisés](https://developers.openai.com/api/docs/guides/custom-mcp-server).

### Gemini {#gemini}

Vérifié dans l’aide de Google le 9 décembre 2026. Google permet d’ajouter une application
personnalisée dans l’application web Gemini si vous avez 18 ans ou plus et êtes aux États-Unis,
connecté avec un compte Google personnel (pas professionnel ni scolaire), avec l’historique
activé ; elle n’est proposée qu’en anglais. Une fois ajoutée, elle fonctionne aussi dans
l’application mobile Gemini.

1. Sur [gemini.google.com](https://gemini.google.com), ouvrez **Settings → Connected Apps** (ou
   **Personal Intelligence → Connected Apps**).
2. Sous **Custom apps**, cliquez sur **Add a custom app**.
3. Saisissez `https://analyticstrend.com/mcp` et cliquez sur **Next**.
4. Connectez-vous à AnalyticsTrend, choisissez le compte, l’accès et la durée, puis cliquez sur
   **Autoriser**.

Gemini vous demande de confirmer chaque action qui écrit, comme la création d’un objectif.

### Votre connexion {#your-connection}

Elle apparaît dans **Compte → Jetons d’accès** comme **Application connectée**, avec les autres
jetons du compte, et compte parmi les dix qu’une personne peut avoir dans un compte. Connecter de
nouveau la même application au même compte remplace sa connexion précédente. Révoquez-la à cet
endroit à tout moment, ou demandez à un Admin de le faire : elle cesse de fonctionner aussitôt.

## Avec un jeton, pour les autres clients {#with-a-token}

Un client qui ne peut pas se connecter, ou auquel vous préférez donner une clé, peut utiliser un
**jeton d’accès personnel**.

1. **Créez un jeton.** Dans **Compte → Jetons d’accès**, choisissez **Nouveau jeton**, donnez-lui un nom, comme « Portable », et
   choisissez :
   - **Ce qu’il peut faire :** « Lire les rapports » ou, pour les membres Écriture et Admin,
     « Lire les rapports, créer des projets, et créer et modifier des objectifs et des
     entonnoirs ».
   - **Expire après :** 1 semaine, 2 semaines, 1 mois ou 6 mois.
2. **Copiez-le.** Le jeton, qui commence par `at_pat_`, n’est affiché qu’une fois. Collez-le dès
   maintenant dans votre client.

Chaque client a besoin des trois mêmes choses :

| | |
| --- | --- |
| Adresse | `https://analyticstrend.com/mcp` |
| Transport | Streamable HTTP |
| En-tête | `Authorization: Bearer at_pat_…` |

## Les étapes pour chaque client {#steps-for-each-client}

### Claude Code {#claude-code}

Une seule commande, puis connectez-vous : lancez `/mcp` dans Claude Code, choisissez
`analyticstrend` puis **Authenticate**.

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp
```

Ou, avec votre jeton à la place de `at_pat_…` :

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp --header "Authorization: Bearer at_pat_…"
```

Ajoutez `--scope user` pour l’avoir dans chaque projet plutôt que dans le seul projet en cours.

### Claude Desktop {#claude-desktop}

Suivez les étapes du connecteur sous [Claude](#claude) : Claude Desktop les partage avec
claude.ai, il suffit donc de vous connecter, sans jeton à coller.

### Grok Build (anciennement Cursor) {#cursor}

Vérifié dans la documentation de Grok Build le 9 décembre 2026. Utilisez
[Ajouter à Grok Build](#one-click), ou ajoutez-le vous-même dans `.cursor/mcp.json` dans votre
projet, ou `~/.cursor/mcp.json` pour tous les projets (Grok Build a gardé le dossier de Cursor), et
connectez-vous quand il le demande :

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Ou, avec un jeton :

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp",
      "headers": { "Authorization": "Bearer ${env:ANALYTICSTREND_TOKEN}" }
    }
  }
}
```

Définissez `ANALYTICSTREND_TOKEN` avec votre jeton dans votre environnement, pour qu’il ne soit
jamais écrit dans un fichier que vous pourriez committer.

### VS Code {#vs-code}

Vérifié dans la documentation de VS Code le 9 décembre 2026. Utilisez
[Ajouter à VS Code](#one-click), ou ajoutez-le vous-même dans `.mcp.json` dans votre projet, ou
`~/.copilot/mcp-config.json` pour tous les projets :

```json
{
  "mcpServers": {
    "analyticstrend": {
      "type": "http",
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

La première fois, choisissez **Authenticate** dans les actions du serveur et connectez-vous.
VS Code abandonne `.vscode/mcp.json` et son format `servers`, qu’il prévoit de ne plus lire en
février 2027 : pour une nouvelle configuration, utilisez les fichiers ci-dessus.

### GitHub Copilot {#copilot}

Vérifié dans la documentation de GitHub le 9 décembre 2026.

- **Dans VS Code,** Copilot utilise le serveur ajouté [ci-dessus](#vs-code).
- **Copilot CLI** l’ajoute en une commande, avec votre jeton à la place de `at_pat_…` :

  ```sh
  copilot mcp add --transport http --header "Authorization: Bearer at_pat_…" analyticstrend https://analyticstrend.com/mcp
  ```

- **Visual Studio, les IDE JetBrains, Xcode et Eclipse** prennent l’adresse et l’en-tête du
  [tableau ci-dessus](#with-a-token) dans leur propre `mcp.json`. Visual Studio peut plutôt vous
  connecter : laissez l’en-tête de côté et cliquez sur **Auth** au-dessus du serveur dans le
  fichier.
- **Copilot Chat sur github.com** ne propose que les outils de GitHub : il ne peut pas se
  connecter.

### Autres clients {#other-clients}

Tout client qui se connecte à un serveur MCP distant en Streamable HTTP et peut envoyer un en-tête
fonctionne avec les trois valeurs ci-dessus.

### Depuis un annuaire MCP {#mcp-directory}

AnalyticsTrend figure dans le [registre MCP officiel](https://registry.modelcontextprotocol.io/v0/servers?search=com.analyticstrend) sous le nom
`com.analyticstrend/analytics-trend`. Un client ou un annuaire qui lit ce registre peut l’afficher
dans sa liste : vous l’ajoutez alors depuis celle-ci, sans taper l’adresse. C’est le même serveur,
et vous vous connectez en vous identifiant ou avec un jeton, comme ci-dessus. Une copie
auto-hébergée n’y figure pas : ajoutez-la par [sa propre adresse](#own-copy).

## Quoi demander {#what-to-ask}

- « Quelles sources ont le mieux converti sur Inscription à la newsletter le mois dernier ? »
- « Combien de visiteurs sont venus du Canada cette semaine, par navigateur ? »
- « Crée un objectif pour /thank-you. »
- « Construis un entonnoir de Tarifs consultés à Inscription terminée en moins d’une journée. »
- « Donne-moi le lien vers la page qui montre ces chiffres. » Chaque réponse contient un `link`
  vers la page du tableau de bord qui montre les mêmes chiffres, pour que vous puissiez les
  vérifier. Le lien d’un objectif ouvre la page Objectifs, pas un objectif en particulier.
- « Quels événements et quelles propriétés ce projet envoie-t-il ? » `describe_project` répond avec
  les noms d’événements, leurs clés de propriétés, les valeurs envoyées par au moins 5 visiteurs,
  ainsi que les objectifs et les entonnoirs du projet.
- « Comment installer le suivi dans mon framework ? » `search_docs` trouve les 5 meilleures
  sections de ces guides et de la référence, dans l’une des cinq langues, chacune avec un lien.
- « Mon nouveau suivi est-il bien arrivé ? » `check_install` indique si des événements sont arrivés
  ces dernières minutes (5 par défaut, 60 au plus), avec le nom et le nombre de chaque événement,
  et rien d’autre.

Les outils qu’il utilise, et ce à quoi chacun répond, se trouvent dans la référence des
[outils MCP](/fr/reference/mcp-tools).

## Ce à quoi il a accès {#what-it-can-reach}

- **Vos rapports,** pour chaque projet que vous voyez dans le compte du jeton : les totaux que
  montre le tableau de bord, pour n’importe quelle période et n’importe quels filtres. Le jeton
  d’un membre en Lecture ou en Écriture n’atteint que les projets de sa liste.
- **Les objectifs et les entonnoirs,** créés et modifiés, avec un jeton autorisé à les modifier et
  tant que vous êtes membre Écriture ou Admin. Rien n’est jamais supprimé par MCP.
- **De nouveaux projets,** avec le même jeton et le même rôle. La réponse contient la clé
  d’écriture du nouveau projet, [publique par conception](/fr/guide/projects#the-write-key), pour
  son installation.
- **Jamais :** les événements bruts, les identifiants des visiteurs, les exports, les membres, les
  paramètres ni les clés d’écriture des projets existants. Une étape d’entonnoir atteinte par
  moins de 5 visiteurs reste masquée, comme à l’écran.

Votre rôle est vérifié à chaque appel : si un Admin fait de vous un membre Lecture, votre connexion
cesse aussitôt de modifier les objectifs.

**Ce que garde une connexion.** Pour une application que vous avez connectée en vous identifiant,
AnalyticsTrend garde le nom de l’application et l’hôte vers lequel elle renvoie, les empreintes de
ses jetons d’accès et de renouvellement (jamais les jetons eux-mêmes), l’accès que vous avez choisi,
sa date d’expiration et la dernière fois qu’elle a servi. Elle est gardée jusqu’à ce que vous ou un
Admin la révoquiez, que la même application se reconnecte, que les jetons d’accès soient désactivés
pour vous, ou que vous quittiez le compte ; une connexion expirée reste listée comme expirée
jusqu’à ce qu’elle soit supprimée.

**Où vont les réponses.** Tout ce que vous demandez à votre assistant, et ce qu’AnalyticsTrend
répond, part chez le fournisseur d’IA qui est derrière, selon les conditions de ce fournisseur.
C’est à vous d’en décider : les réponses sont des totaux, jamais rien qui identifie un visiteur. Une valeur de propriété n’apparaît que si au moins 5 visiteurs l’ont envoyée, et `check_install`
ne répond qu’avec des noms d’événements et des nombres.

## Expiration et révocation {#expiry-and-revoking}

Une connexion ou un jeton cesse de fonctionner à sa date d’expiration, et **Compte → Jetons
d’accès** le marque comme expiré, jusqu’à ce qu’il soit supprimé ; une application connectée repasse
par **Autoriser**. Révoquez-en un à cet endroit à tout moment ; un Admin peut révoquer celui de
n’importe qui. Si un Admin désactive les jetons d’accès pour vous, ou si vous quittez le compte,
vos connexions et vos jetons dans ce compte sont supprimés.

Chaque connexion ou jeton peut faire 60 appels par minute. Au-delà, la réponse est une courte attente.

## Sur votre propre copie {#own-copy}

Une [copie auto-hébergée](/fr/guide/self-hosting) a son propre serveur MCP : utilisez l’adresse
de votre copie suivie de `/mcp`, comme `https://analytics.example.org/mcp`, partout où cette page
indique `https://analyticstrend.com/mcp`. Tout le reste fonctionne de la même façon.
