---
description: Créer un compte, se connecter, et comment identifiants, comptes et projets s’articulent dans AnalyticsTrend.
source: 3ff85fb62f445bf2
---

# Votre compte

AnalyticsTrend distingue trois choses :

- Un **identifiant**, c’est vous : une adresse e-mail et un mot de passe.
- Un **compte**, c’est celui à qui appartiennent les données : une entreprise, une équipe, ou
  simplement vous. Il a des projets et des membres.
- Un **projet**, c’est une chose que vous mesurez : un site web ou une extension de navigateur.
  Il appartient à un compte.

Un même identifiant peut appartenir à plusieurs comptes, avec un [rôle](/fr/guide/members-and-roles)
différent dans chacun. Le développeur indépendant qui instrumente les extensions de trois clients
a un identifiant et trois comptes, et ne voit jamais les chiffres d’un client pendant qu’il
travaille dans le compte d’un autre.

## Créer un compte {#signing-up}

N’importe qui peut créer un compte sur analyticstrend.com. Vous choisissez une adresse e-mail,
un mot de passe d’au moins 12 caractères et un nom pour votre premier compte. Vous en devenez
l’admin.

Un e-mail de confirmation suit. Tant que vous n’avez pas ouvert son lien et choisi
**Confirmer**, vous pouvez tout utiliser sauf inviter des personnes. S’il n’arrive pas, le
tableau de bord propose d’en envoyer un autre : deux de plus par jour, trois en comptant le
premier.

Une personne invitée dans un compte existant s’inscrit par le [lien
d’invitation](/fr/guide/members-and-roles#accepting-an-invitation), qui crée son identifiant au
moment où elle rejoint le compte. Un e-mail de confirmation la suit elle aussi, car la personne
qui a envoyé l’invitation a également vu le lien.

## Se connecter et se déconnecter {#signing-in-and-out}

Chaque identifiant se connecte avec son mot de passe et un code à 6 chiffres issu d’une
application d’authentification, comme Google Authenticator, 1Password ou Authy. Vous la
configurez en créant votre compte ou en acceptant une invitation ; un identifiant créé avant
l’arrivée de la connexion à deux facteurs la configure à sa connexion suivante. La
configuration affiche un QR code et la même clé en texte, pour qu’une application ou un
gestionnaire de mots de passe puisse prendre l’un ou l’autre, puis dix **codes de
récupération** : gardez-les en lieu sûr, car chacun vous connecte une fois si vous perdez
l’application. Un gestionnaire de mots de passe qui détient la clé peut remplir le code, et le
formulaire s’envoie de lui-même.

Cocher **Faire confiance à ce navigateur pendant 30 jours** permet à ce navigateur de se
passer du code jusque-là. Changer de mot de passe, passer à un nouvel authentificateur ou
choisir **Oublier les navigateurs de confiance** dans **Compte → Général** met fin à cette
confiance partout. Laissez la case décochée sur un ordinateur partagé.

Dans **Compte → Général**, le panneau **Connexion à deux facteurs** indique combien de codes de
récupération il reste, en crée de nouveaux et vous fait passer à un nouvel authentificateur ;
chaque action demande un code actuel. La connexion à deux facteurs ne peut pas être
désactivée.

**Authentificateur perdu ?** Utilisez un code de récupération. S’il ne vous en reste plus, un
Admin de votre compte peut la réinitialiser depuis **Membres**, et vous la configurez à nouveau
à votre connexion suivante. Sans Admin à qui le demander, choisissez **Authentificateur
perdu ?** après votre mot de passe : nous vous envoyons un lien par e-mail et, une fois que vous
l’avez confirmé, la connexion à deux facteurs est supprimée au bout de 7 jours. Chaque Admin de
vos comptes en est informé et peut l’annuler, et vous aussi, en vous connectant avec un code.
C’est ce délai qui arrête quelqu’un qui n’a que votre mot de passe et votre boîte de réception.
Si vous ne pouvez plus non plus accéder à vos e-mails, récupérez d’abord votre adresse e-mail.

Une session dure 24 heures à partir de la connexion, quel que soit son usage. Après 10 mauvais mots
de passe pour un même e-mail, ou 30 depuis une même adresse, la connexion attend 15 minutes.

Si vous oubliez votre mot de passe, choisissez **Mot de passe oublié ?** sur la page de
connexion. L’e-mail contient un lien qui fonctionne une fois, pendant une heure. Trois liens au
plus sont envoyés à une même adresse en une heure, et la page répond de la même façon que
l’adresse ait un identifiant ou non, si bien qu’elle ne peut pas servir à découvrir qui en a un.

Définir un nouveau mot de passe de cette façon déconnecte chaque session ouverte avec l’ancien,
ce qui en fait aussi le moyen de couper l’accès d’un ordinateur portable perdu.

## Travailler dans plusieurs comptes {#working-in-several-accounts}

Le compte dans lequel vous travaillez est nommé en haut de la barre latérale. Choisissez-le pour
passer à un autre ou pour créer un nouveau compte. Un compte dont le domaine e-mail est vérifié y
est marqué **Organisation** ; voir [organisations et domaines](/fr/guide/organizations).

Un nouveau compte démarre vide, avec vous comme admin. Sur une installation où l’inscription se
fait par code d’invitation, en créer un demande aussi un code.

Un lien vers un projet s’ouvre dans le compte de ce projet, si bien qu’un lien envoyé par un
collègue fonctionne même si vous travailliez dans un autre compte, du moment que vous êtes
membre du sien.

## Notifications par e-mail {#email-notifications}

Trois e-mails peuvent vous apporter des nouvelles de vos projets, chacun choisi par vous pour
chaque compte auquel vous appartenez, dans **Compte → Notifications** :

- **Le rapport hebdomadaire.** Un court résumé de chaque projet que vous voyez dans le compte, le lundi matin dans
  le fuseau horaire du compte : visiteurs ou utilisateurs par rapport à la semaine précédente,
  événements et les trois principaux, installations et désinstallations pour une extension,
  sources principales pour un site web, et un lien vers chaque projet. Il est désactivé tant que
  vous ne l’activez pas, et la page des projets le propose.
- **L’alerte d’absence d’événements.** Un e-mail quand un projet qui recevait des événements
  s’arrête pendant 24 heures, ce qui signifie généralement qu’une version a cassé l’envoi, et un
  autre quand les événements reviennent. Elle est activée pour les admins et les membres au rôle
  Écriture, et désactivée pour les lecteurs, jusqu’à ce que vous choisissiez.
- **L’alerte de pic de trafic.** Un e-mail le jour où les visiteurs d’un projet, ou ses
  utilisateurs, atteignent le double de sa journée habituelle sur les quatre dernières semaines,
  et au moins 100, vérifié toutes les heures en jours UTC. Pour un site web, il dit d’où ils
  venaient et où ils sont arrivés. Au plus un par jour et par projet, et aucun pour un projet qui
  a moins d’une semaine d’historique. Activée pour les admins et les membres Écriture,
  désactivée pour les lecteurs, jusqu’à ce que vous choisissiez.

Les trois ne vont qu’à une adresse confirmée et contiennent des chiffres et des noms de
projets, rien sur les personnes que mesurent vos projets. Chacun a un lien qui désactive cet
e-mail pour ce compte, sans se connecter, et les messageries qui affichent leur propre bouton de
désabonnement utilisent le même lien.

## Renommer, quitter et supprimer {#renaming-leaving-and-deleting}

Tout cela se trouve dans **Compte → Général**.

- **Renommer** le compte. Admin uniquement. Les membres voient le nouveau nom aussitôt.
- **Quitter** le compte. Tout le monde le peut, sauf le dernier admin, qui doit d’abord nommer
  quelqu’un d’autre admin. Un compte n’est jamais sans admin.
- **Supprimer** le compte. Admin uniquement, et vous saisissez son nom pour confirmer. Chaque
  projet disparaît avec lui, avec tous ses événements et son historique. Les membres gardent leur
  identifiant et leurs autres comptes. Chaque admin reçoit un e-mail une fois le compte supprimé.
  C’est irréversible.

## Ce qu’AnalyticsTrend conserve sur vous {#what-analyticstrend-keeps-about-you}

Votre adresse e-mail, une empreinte de votre mot de passe, la clé de votre authentificateur,
chiffrée, vos codes de récupération, sous forme d’empreintes, les comptes auxquels vous
appartenez, et la langue dans laquelle vous lisez le tableau de bord et ses e-mails. Rien sur les personnes que mesurent vos projets ne les identifie ; voir [ce
qu’il collecte](/fr/guide/what-is-analyticstrend#what-it-collects).
