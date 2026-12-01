import type { Catalog } from "../../catalog.ts";
import type en from "../en/auth.ts";

export default {
    email: "Correo",
    password: "Contraseña",
    createAccount: "Crear cuenta",
    createAnAccount: "Crear una cuenta",
    somethingWrong: "Algo salió mal",
    backToSignIn: "Volver a iniciar sesión",

    signupTitle: "Crea tu cuenta",
    alreadyHave: "¿Ya tienes una cuenta? <signin>Inicia sesión</signin>.",
    inviteCode: "Código de invitación",
    // A self-hosted copy's signup (lib/site.tsx).
    setupCode: "Código de configuración",
    setupCodeHint: "El servidor lo mostró en su registro al arrancar.",
    signupClosed: "El registro está cerrado aquí. Pide una invitación a un admin de tu equipo.",
    runBy: "Esta copia de AnalyticsTrend la gestiona {organisation}, responsable de tus datos.",
    accountName: "Nombre de la cuenta",
    passwordRule: "Usa al menos 12 caracteres.",
    leaveBlank: "Deja esto vacío",
    productNews: "Enviarme noticias del producto de vez en cuando",
    acceptsTerms:
        "Crear una cuenta supone aceptar los <terms>Términos</terms> y la <privacy>política de privacidad</privacy>.",
    couldNotCreate: "No se pudo crear la cuenta.",
    tooManySignups:
        "Ya se han creado dos cuentas desde esta red hoy. Inténtalo mañana, o pide a un compañero que te invite.",

    signInTitle: "Iniciar sesión",
    forgotPassword: "¿Olvidaste tu contraseña?",
    newHere: "¿Eres nuevo? <signup>Crea una cuenta</signup>.",
    wrongEmailOrPassword: "El correo o la contraseña no son correctos",
    passwordChanged: "Tu contraseña se ha cambiado. Inicia sesión con la nueva.",
    tookTooLong: "Ha tardado demasiado. Vuelve a iniciar sesión.",

    forgotTitle: "Restablece tu contraseña",
    remembered: "¿Ya la recuerdas? <signin>Inicia sesión</signin>.",
    resetSent:
        "Si hay una cuenta con esa dirección, va de camino un enlace para elegir una nueva contraseña. Funciona durante una hora. Revisa la carpeta de spam si no ha llegado en unos minutos.",
    forgotLead:
        "Escribe el correo con el que te registraste y te enviaremos un enlace para elegir una nueva contraseña.",
    sendLink: "Enviar el enlace",
    enterSignupEmail: "Escribe la dirección de correo con la que te registraste",
    newPasswordTitle: "Elige una nueva contraseña",
    linkExpiredAsk: "¿Ha caducado el enlace? <request>Pide uno nuevo</request>.",
    newPassword: "Nueva contraseña",
    newPasswordRule:
        "Usa al menos 12 caracteres. Se cerrará la sesión en todos los dispositivos que usaban tu contraseña anterior.",
    setNewPassword: "Guardar la nueva contraseña",
    linkIncomplete:
        "Este enlace está incompleto. Vuelve a abrir el enlace del correo, o <request>pide uno nuevo</request>.",
    resetFailed: "No ha funcionado. Pide un enlace nuevo e inténtalo otra vez.",

    codeTitle: "Introduce tu código",
    useAppCode: "Usar un código de la aplicación",
    useRecoveryCode: "Usar un código de recuperación",
    lostAuthenticator: "¿Perdiste tu autenticador?",
    recoveryLead:
        "Introduce uno de los códigos de recuperación que guardaste al configurar el inicio de sesión en dos pasos. Cada uno sirve una vez.",
    codeLead:
        "Abre tu aplicación de autenticación o tu gestor de contraseñas e introduce el código de 6 dígitos de AnalyticsTrend.",
    recoveryCode: "Código de recuperación",
    code: "Código",
    trustBrowser: "Confiar en este navegador durante 30 días",
    trustDescription:
        "Aquí no se pedirá el código hasta entonces. Déjalo sin marcar en un ordenador compartido.",
    continue: "Continuar",

    setupTitle: "Configura el inicio de sesión en dos pasos",
    setupLead:
        "Cada inicio de sesión de AnalyticsTrend pide un código de una aplicación de autenticación además de la contraseña. Lleva un minuto.",
    scanStep:
        "<strong>Escanea esto</strong> con tu aplicación de autenticación o tu gestor de contraseñas.",
    qrLabel: "Código QR para tu aplicación de autenticación",
    orEnterKey: "O introduce esta clave",
    copyKey: "Copiar la clave",
    enterCodeStep: "<strong>Introduce el código</strong> que muestra.",
    turnOn: "Activar el inicio de sesión en dos pasos",
    saveCodesTitle: "Guarda tus códigos de recuperación",
    saveCodesLead:
        "Si pierdes tu autenticador, cada código te permite iniciar sesión una vez. Es la única vez que se muestran.",
    recoveryCodes: "Códigos de recuperación",
    recoveryCodesFile: "Códigos de recuperación de AnalyticsTrend",
    copy: "Copiar",
    download: "Descargar",
    savedThem: "Los he guardado en un lugar seguro",
    continueToDashboard: "Continuar al panel",

    checkEmailTitle: "Revisa tu correo",
    emailedLead:
        "Hemos enviado un enlace a tu dirección de correo. Cuando lo confirmes, el inicio de sesión en dos pasos se quitará a los 7 días y lo volverás a configurar en tu próximo inicio de sesión.",
    emailedAdmins:
        "Se avisa a cada Admin de tus cuentas y cualquiera puede cancelarlo. Tú también, iniciando sesión con un código antes de esa fecha.",
    emailedWait:
        "La espera es lo que lo hace seguro: alguien que solo tenga tu contraseña y tu bandeja de entrada no puede entrar antes.",
    resetWaitingTitle: "Ya hay un restablecimiento en espera",
    removedOn:
        "El inicio de sesión en dos pasos de esta cuenta se quitará el {day} y lo volverás a configurar en tu próximo inicio de sesión.",
    adminsWereTold:
        "Se avisó a cada Admin de tus cuentas y cualquiera puede cancelarlo. Tú también, iniciando sesión con un código antes de esa fecha.",
    backToCode: "Volver al código",
    useRecoveryLead:
        "<recovery>Usa un código de recuperación</recovery>, uno de los diez que guardaste al configurarlo.",
    askAdminLead:
        "O pide a un Admin de tu cuenta que lo restablezca desde Miembros. Después lo vuelves a configurar en tu próximo inicio de sesión.",
    resetByEmailLead:
        "O restablécelo por correo. Te enviamos un enlace; cuando lo confirmes, el inicio de sesión en dos pasos se quita a los 7 días y se avisa a cada Admin de tus cuentas. La espera protege tu cuenta de alguien que solo tenga tu contraseña.",
    noEmailEither:
        "Si tampoco puedes entrar en tu correo, recupera primero tu dirección de correo.",
    emailResetLink: "Enviarme un enlace para restablecerlo",
    couldNotSend: "No se pudo enviar. Inténtalo de nuevo en un momento.",

    linkExpiredTitle: "Este enlace ha caducado",
    linkExpiredLead:
        "Tenía más de una hora o ya se usó. Inicia sesión y elige otra vez ¿Perdiste tu autenticador? para recibir uno nuevo.",
    resetIsWaitingTitle: "El restablecimiento está en espera",
    resetTwoFactorTitle: "Restablecer el inicio de sesión en dos pasos",
    resetFor:
        "Para <strong>{email}</strong>. El inicio de sesión en dos pasos se quita 7 días después de que confirmes, y se avisa a cada Admin de tus cuentas, para que cualquiera pueda detenerlo.",
} satisfies Catalog<typeof en>;
