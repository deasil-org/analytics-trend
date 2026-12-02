import type { Catalog } from "../../catalog.ts";
import type en from "../en/connect.ts";

export default {
    title: "Connecter une application à AnalyticsTrend",
    wantsAccess: "<strong>{app}</strong> souhaite se connecter à votre compte AnalyticsTrend.",
    sendsBackTo: "Quel que soit votre choix, elle vous renvoie vers <strong>{host}</strong>.",
    localWarning:
        "Cette application s’exécute sur votre propre ordinateur, où n’importe quel programme peut utiliser n’importe quel nom. Ne l’autorisez que si vous venez de la lancer.",
    account: "Compte",
    access: "Accès",
    accessRead: "Lire les rapports",
    accessManage:
        "Lire les rapports, créer des projets, et créer et modifier des objectifs et des entonnoirs",
    staysConnected: "Reste connectée pendant",
    allow: "Autoriser",
    cancel: "Annuler",
    notAllowed: "Aucun de vos comptes ne vous permet encore de connecter des applications.",
    invalidTitle: "Cette connexion ne peut pas être établie",
    appRequestRefused: "La demande de l’application n’a pas pu être acceptée.",
    backTo: "Retour à {host}",
} satisfies Catalog<typeof en>;
