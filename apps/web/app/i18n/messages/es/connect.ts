import type { Catalog } from "../../catalog.ts";
import type en from "../en/connect.ts";

export default {
    title: "Conectar una aplicación a AnalyticsTrend",
    wantsAccess: "<strong>{app}</strong> quiere conectarse a tu cuenta de AnalyticsTrend.",
    sendsBackTo: "Elijas lo que elijas, te devuelve a <strong>{host}</strong>.",
    localWarning:
        "Esta aplicación se ejecuta en tu propio ordenador, donde cualquier programa puede usar cualquier nombre. Permítela solo si acabas de iniciarla.",
    account: "Cuenta",
    access: "Acceso",
    accessRead: "Leer informes",
    accessManage: "Leer informes, crear proyectos, y crear y cambiar objetivos y embudos",
    staysConnected: "Sigue conectada durante",
    allow: "Permitir",
    cancel: "Cancelar",
    notAllowed: "Ninguna de tus cuentas te permite todavía conectar aplicaciones.",
    invalidTitle: "No se puede hacer esta conexión",
    appRequestRefused: "No se pudo aceptar la solicitud de la aplicación.",
    backTo: "Volver a {host}",
} satisfies Catalog<typeof en>;
