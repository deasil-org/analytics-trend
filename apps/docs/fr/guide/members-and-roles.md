---
description: Inviter des personnes dans un compte, ce que chaque rôle permet, les projets que voit chaque membre, et comment le dernier admin est protégé.
source: fd2500a14fb17054
---

# Membres et rôles

Avec l’essai gratuit, un compte accueille 100 personnes, invitations en attente comprises : vous et
99 autres. Révoquer une invitation ou retirer un membre libère une place. Un compte avec
une offre payante a des membres illimités.

Un même identifiant peut appartenir à plusieurs comptes. Passez de l’un à l’autre depuis le nom
du compte en haut de la barre latérale.

## Rôles {#roles}

Chaque membre a l’un de trois rôles dans chaque compte auquel il appartient.

| Action | Lecture | Écriture | Admin |
|---|---|---|---|
| Voir chaque rapport et chaque paramètre de ses projets | ✓ | ✓ | ✓ |
| Voir la clé d’écriture de ses projets | ✓ | ✓ | ✓ |
| Voir les membres et les invitations en attente | | | ✓ |
| Voir l’utilisation | | | ✓ |
| Créer un projet ; renouveler une clé d’écriture | | ✓ | ✓ |
| Supprimer un projet | | | ✓ |
| Inviter des personnes ; changer les rôles ; retirer des membres | | | ✓ |
| Ajouter et vérifier des domaines | | | ✓ |
| Renommer ou supprimer le compte | | | ✓ |

Un Admin voit tous les projets du compte. Un membre en Lecture ou en Écriture ne voit que les
projets qu’un Admin a choisis pour lui : voir [choisir les projets d’un
membre](#choosing-a-members-projects).

La facturation sera elle aussi réservée aux admins à son arrivée. D’ici là, chaque compte est en
essai gratuit.

Voir la clé d’écriture n’est pas un privilège à protéger : elle est [publique par
conception](/fr/guide/projects#the-write-key), et toute personne qui a installé votre extension
peut la lire.

Un compte a toujours au moins un admin. Le dernier admin ne peut ni partir, ni être retiré, ni
être rétrogradé tant que quelqu’un d’autre n’a pas été nommé admin.

## Inviter quelqu’un {#inviting-someone}

Dans **Compte → Membres**, un admin choisit **Inviter quelqu’un**, puis saisit une adresse e-mail,
un rôle et, pour Lecture ou Écriture, les projets que la personne verra. Lecture est le rôle par
défaut, parce que c’est le plus sûr à confier par erreur.

Inviter attend que votre propre adresse e-mail soit confirmée. D’ici là, le tableau de bord le
signale, avec un bouton qui envoie un nouveau lien de confirmation.

AnalyticsTrend envoie l’invitation par e-mail à cette adresse, en nommant le compte, le rôle et
vous, et une réponse vous parvient. L’écran indique si l’e-mail est parti, et affiche le lien une
fois dans tous les cas, pour que vous puissiez l’envoyer vous-même si l’e-mail arrive dans les
indésirables. Le lien :

- fonctionne une fois, pendant 7 jours ;
- ne fonctionne que pour l’adresse pour laquelle il a été créé ;
- cesse de fonctionner dès que vous choisissez **Révoquer**.

**Renouveler le lien** et **Révoquer** se trouvent dans le menu au bout de la ligne de chaque
invitation en cours. **Renouveler le lien** crée un nouveau lien avec 7 nouveaux jours, l’envoie par
e-mail et désactive l’ancien.

Pour éviter que les invitations ne deviennent un moyen de remplir la boîte d’un inconnu,
AnalyticsTrend écrit à une même adresse au plus trois fois par jour depuis un compte, depuis un
compte au plus 50 fois par jour au total, et depuis l’ensemble des comptes au plus 200 fois par
jour. Au-delà de l’une de ces limites, le lien est tout de même créé et affiché, simplement pas
envoyé par e-mail.

Si le compte est une [organisation](/fr/guide/organizations), inviter une adresse hors de ses
domaines vérifiés vous demande d’abord de confirmer, et le membre est marqué **Externe**.

## Accepter une invitation {#accepting-an-invitation}

Ouvrir le lien affiche le compte, le rôle et la personne qui l’a envoyé.

- **Pas encore d’identifiant :** choisissez un mot de passe et vous y êtes. Aucun code
  d’invitation n’est nécessaire. Un e-mail de confirmation suit, et inviter d’autres personnes
  l’attend, car la personne qui vous a invité a aussi vu le lien.
- **Déjà un identifiant :** connectez-vous, et l’invitation ajoute le compte à ceux que vous avez.
- **Connecté sous une autre identité :** la page indique pour quelle adresse est l’invitation.
  Déconnectez-vous et reconnectez-vous avec cette adresse.

## Changer les rôles et retirer des membres {#changing-roles-and-removing-members}

Un admin change le rôle de n’importe qui avec **Modifier**, dans le menu au bout de sa ligne, et le
retire avec **Retirer** dans le même menu, qui demande d’abord confirmation. Un membre retiré garde
son identifiant et ses autres comptes ; il cesse simplement de voir celui-ci. Pour quitter vous-même
un compte, utilisez **Compte → Général**.

### Réinitialiser la connexion à deux facteurs d’un membre {#resetting-a-member-s-two-factor-sign-in}

La colonne **Deux facteurs** indique la connexion à deux facteurs de chaque membre : **Activée**,
**Pas encore configurée** pour quelqu’un qui ne s’est pas connecté depuis son arrivée, ou
**Réinitialisée le** et une date tant qu’une réinitialisation demandée par e-mail est en attente.
Pour un membre qui a perdu son authentificateur et ses codes de récupération, un admin choisit
**Réinitialiser la connexion à deux facteurs** dans son menu et confirme : le membre est déconnecté
partout et configure un nouvel authentificateur à sa prochaine connexion. Son mot de passe reste
nécessaire, si bien qu’une réinitialisation ne laisse jamais entrer quelqu’un d’autre. Un
identifiant est une même personne dans tous les comptes auxquels elle appartient, si bien que la
réinitialisation s’applique partout où elle se connecte.

Quand un membre demande une réinitialisation par e-mail, chaque admin de ses comptes reçoit un
e-mail, et la réinitialisation attend 7 jours. Si quelque chose vous semble anormal, choisissez
**Annuler la réinitialisation** dans son menu. Votre propre connexion à deux facteurs se trouve dans
**Compte → Général**. Voir [se connecter et se déconnecter](/fr/guide/accounts#signing-in-and-out).

## Choisir les projets d’un membre {#choosing-a-members-projects}

Un Admin voit tous les projets du compte, y compris ceux créés plus tard. Un membre en Lecture ou
en Écriture ne voit que les projets de sa liste. Un admin les coche sous **Projets** en invitant
quelqu’un, et les change avec **Modifier**, dans le menu du membre. La colonne **Projets** de
**Compte → Membres** indique **Tous** pour un Admin, ou le nombre de projets des autres.

- **Tous les projets** coche tous les projets qui existent maintenant. Un projet créé plus tard
  n’est pas ajouté : un admin l’ajoute sur la page du membre.
- Un membre en Écriture qui crée un projet le reçoit dans sa liste.
- Un projet absent de la liste d’un membre n’existe pas pour lui : ses pages, ses liens et l’API
  répondent comme s’il manquait. Ses e-mails et ses jetons d’accès ne couvrent que ses projets.
- Un membre en Lecture ou en Écriture ne voit rien du compte dans son ensemble : ni ses membres, ni
  ses invitations, ni son utilisation.
- Nommer quelqu’un Admin lui donne tous les projets. Passer un Admin en Écriture ou en Lecture
  garde cochés tous les projets qui existent alors ; décochez ceux qu’il ne doit plus voir.
- Une invitation donne les projets pour lesquels elle a été faite, et aucun autre, même quand son
  lien est renouvelé. Si tous sont supprimés avant qu’elle soit acceptée, la page de l’invitation
  indique que le projet n’est plus disponible, et l’invitation ne peut pas être acceptée.
  Invitez à nouveau la personne à un autre projet.

Une agence peut garder un seul compte pour tous ses clients, et inviter chaque client comme membre
en Lecture qui ne voit que ses propres sites.

## Jetons d’accès {#access-tokens}

Un jeton d’accès personnel permet à un assistant IA de lire les rapports des projets que son propriétaire
voit dans ce compte, par MCP et, si
son propriétaire le choisit, de créer des projets et de créer et modifier des objectifs et des
entonnoirs. Les admins peuvent toujours en créer un. Les autres le peuvent dès qu’un Admin les y
autorise : dans **Compte → Membres**, la colonne **Jetons d’accès** indique si chaque membre y a
droit, et **Modifier**, dans le menu du membre, porte l’interrupteur
**Autoriser les jetons d’accès**.

Désactiver supprime aussitôt les jetons de ce membre dans ce compte, comme le fait son retrait.
C’est aussi le cas quand un Admin passe au rôle Écriture ou Lecture ; autorisez-lui ensuite les
jetons d’accès pour qu’il puisse en créer de nouveaux. Un Admin voit les jetons de chaque membre
dans **Compte → Jetons d’accès**, et peut révoquer n’importe lequel. Un jeton ne fait jamais plus
que ce que permet le rôle de son propriétaire : le jeton d’un membre Lecture ne fait que lire.
Voir [connecter un assistant IA](/fr/guide/connect-ai).
