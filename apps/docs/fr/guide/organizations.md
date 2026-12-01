---
description: Vérifiez le domaine e-mail de votre entreprise pour faire d’un compte une organisation et marquer Externes les membres hors de ce domaine.
source: 935bb7a36badd561
---

# Organisations et domaines

Un compte devient une **organisation** dès qu’il a un domaine e-mail vérifié. Rien d’autre ne
change : mêmes projets, mêmes membres, mêmes rôles.

## Ce que fait un domaine vérifié {#what-a-verified-domain-does}

- Les membres et les invitations en attente à toute autre adresse sont marqués **Externe · hors
  de acme.com**, en toutes lettres et pas seulement par une couleur.
- Inviter une adresse hors du domaine vous demande d’abord de confirmer, si bien que l’adresse
  personnelle d’un prestataire est toujours une décision et jamais une faute de frappe.
- Le compte est marqué **Organisation** dans le sélecteur de comptes.

Ce qu’il ne fait **pas** : personne ne rejoint le compte du seul fait d’avoir une adresse sur le
domaine, et ce n’est pas une authentification unique. Chaque membre est toujours invité par un
admin.

Un sous-domaine compte comme le domaine : `bob@eng.acme.com` est à l’intérieur de `acme.com`. Un
compte peut vérifier plusieurs domaines, par exemple après un changement de marque, et toute
personne sur l’un d’eux est à l’intérieur.

## Ajouter un domaine {#adding-a-domain}

Dans **Compte → Domaines**, un admin choisit **Ajouter le domaine** et saisit le domaine, comme
`acme.com`. Il commence **Pas encore vérifié**, et il y a deux façons de le prouver.

Les fournisseurs de messagerie publics, comme gmail.com, outlook.com et proton.me, ne peuvent
jamais être revendiqués. Une adresse chez eux ne dit rien de l’organisation à laquelle quelqu’un
appartient.

## Vérifier par DNS {#verify-by-dns}

Cela ne demande aucune approbation, et le domaine est vérifié dès que l’enregistrement est trouvé.

1. L’écran affiche un enregistrement TXT, chaque partie avec un bouton de copie :
   - **Nom :** `_analyticstrend.acme.com`
   - **Valeur :** `analyticstrend-verify=` suivi de 32 lettres et chiffres
2. Ajoutez un enregistrement TXT avec ces valeurs chez l’hébergeur du DNS du domaine.
3. Choisissez **Vérifier le DNS**.

::: tip Le champ du nom attend généralement moins que le nom complet
La plupart des hébergeurs DNS, dont Cloudflare, Namecheap, GoDaddy et la console de Route 53,
ajoutent le domaine pour vous. Saisissez seulement `_analyticstrend` comme nom ou hôte. Saisir
l’ensemble, `_analyticstrend.acme.com`, aboutit souvent à `_analyticstrend.acme.com.acme.com`,
qui n’est jamais trouvé.
:::

Un nouvel enregistrement peut mettre quelques minutes à apparaître, parfois plus. Si la
vérification ne trouve rien, attendez et réessayez ; elle peut s’exécuter une fois toutes les 10
secondes. Pour voir ce que voit le reste du monde :

```bash
dig +short TXT _analyticstrend.acme.com
# or, on Windows
nslookup -type=TXT _analyticstrend.acme.com
```

L’enregistrement n’est lu que lorsque vous choisissez **Vérifier le DNS**, si bien que le
supprimer ensuite ne retire pas la vérification du domaine. Le laisser en place ne coûte rien.

## Vérifier par approbation {#verify-by-approval}

Si vous ne pouvez pas modifier le DNS du domaine, choisissez **Demander une approbation**. Un
opérateur d’AnalyticsTrend examine la demande, avec le nombre de vos membres qui ont déjà une
adresse sur le domaine, ce qui est le signe le plus fort qu’il est bien le vôtre. Vous recevez la
décision par e-mail.

Une demande refusée affiche la raison sur l’écran Domaines. Vous pouvez encore vérifier par DNS
après un refus : la décision portait sur la demande, et un enregistrement publié prouve à lui
seul le contrôle du domaine.

## Retirer un domaine {#removing-a-domain}

**Retirer** enlève un domaine du compte à tout moment, vérifié ou non. S’il était le seul domaine
vérifié, le compte cesse d’être une organisation et les marques Externe disparaissent.
