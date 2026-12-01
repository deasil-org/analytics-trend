import type { Catalog } from "../../catalog.ts";
import type en from "../en/auth.ts";

export default {
    email: "E-mail",
    password: "Senha",
    createAccount: "Criar conta",
    createAnAccount: "Criar uma conta",
    somethingWrong: "Algo deu errado",
    backToSignIn: "Voltar para o login",

    signupTitle: "Crie sua conta",
    alreadyHave: "Já tem uma conta? <signin>Entre</signin>.",
    inviteCode: "Código de convite",
    // A self-hosted copy's signup (lib/site.tsx).
    setupCode: "Código de configuração",
    setupCodeHint: "O servidor mostrou-o no seu registo ao arrancar.",
    signupClosed: "O registo está fechado aqui. Peça um convite a um admin da sua equipa.",
    runBy: "Esta cópia do AnalyticsTrend é gerida por {organisation}, responsável pelos seus dados.",
    accountName: "Nome da conta",
    passwordRule: "Use pelo menos 12 caracteres.",
    leaveBlank: "Deixe isto em branco",
    productNews: "Quero receber novidades ocasionais do produto",
    acceptsTerms:
        "Criar uma conta significa aceitar os <terms>Termos</terms> e a <privacy>política de privacidade</privacy>.",
    couldNotCreate: "Não foi possível criar a conta.",
    tooManySignups:
        "Duas contas já foram criadas a partir desta rede hoje. Tente amanhã, ou peça a um colega para convidar você.",

    signInTitle: "Entrar",
    forgotPassword: "Esqueceu a senha?",
    newHere: "Novo por aqui? <signup>Crie uma conta</signup>.",
    wrongEmailOrPassword: "O e-mail ou a senha estão incorretos",
    passwordChanged: "Sua senha foi alterada. Entre com a nova.",
    tookTooLong: "Demorou demais. Entre novamente.",

    forgotTitle: "Redefina sua senha",
    remembered: "Lembrou? <signin>Entre</signin>.",
    resetSent:
        "Se houver uma conta com esse endereço, um link para escolher uma nova senha está a caminho. Ele funciona por uma hora. Confira a pasta de spam se ele não chegar em alguns minutos.",
    forgotLead:
        "Digite o e-mail com que você se cadastrou, e vamos enviar um link para escolher uma nova senha.",
    sendLink: "Enviar o link",
    enterSignupEmail: "Digite o endereço de e-mail com que você se cadastrou",
    newPasswordTitle: "Escolha uma nova senha",
    linkExpiredAsk: "O link expirou? <request>Peça um novo</request>.",
    newPassword: "Nova senha",
    newPasswordRule:
        "Use pelo menos 12 caracteres. Todos os dispositivos conectados com a senha antiga serão desconectados.",
    setNewPassword: "Salvar a nova senha",
    linkIncomplete:
        "Este link está incompleto. Abra de novo o link do e-mail, ou <request>peça um novo</request>.",
    resetFailed: "Não funcionou. Peça um novo link e tente de novo.",

    codeTitle: "Digite seu código",
    useAppCode: "Usar um código do aplicativo",
    useRecoveryCode: "Usar um código de recuperação",
    lostAuthenticator: "Perdeu seu autenticador?",
    recoveryLead:
        "Digite um dos códigos de recuperação que você salvou ao configurar o login em duas etapas. Cada um funciona uma vez.",
    codeLead:
        "Abra seu aplicativo autenticador ou gerenciador de senhas e digite o código de 6 dígitos do AnalyticsTrend.",
    recoveryCode: "Código de recuperação",
    code: "Código",
    trustBrowser: "Confiar neste navegador por 30 dias",
    trustDescription:
        "O código não será pedido aqui até lá. Deixe desmarcado em um computador compartilhado.",
    continue: "Continuar",

    setupTitle: "Configure o login em duas etapas",
    setupLead:
        "Todo login do AnalyticsTrend pede um código de um aplicativo autenticador além da senha. Isso leva um minuto.",
    scanStep:
        "<strong>Escaneie isto</strong> com seu aplicativo autenticador ou gerenciador de senhas.",
    qrLabel: "Código QR para o seu aplicativo autenticador",
    orEnterKey: "Ou digite esta chave",
    copyKey: "Copiar a chave",
    enterCodeStep: "<strong>Digite o código</strong> que ele mostra.",
    turnOn: "Ativar o login em duas etapas",
    saveCodesTitle: "Salve seus códigos de recuperação",
    saveCodesLead:
        "Se você perder seu autenticador, cada código permite entrar uma vez. Esta é a única vez em que eles aparecem.",
    recoveryCodes: "Códigos de recuperação",
    recoveryCodesFile: "Códigos de recuperação do AnalyticsTrend",
    copy: "Copiar",
    download: "Baixar",
    savedThem: "Salvei os códigos em um lugar seguro",
    continueToDashboard: "Continuar para o painel",

    checkEmailTitle: "Confira seu e-mail",
    emailedLead:
        "Enviamos um link para o seu endereço de e-mail. Quando você confirmar, o login em duas etapas será removido depois de 7 dias, e você o configura de novo no próximo login.",
    emailedAdmins:
        "Todo Admin das suas contas é avisado, e qualquer um deles pode cancelar. Você também, entrando com um código antes disso.",
    emailedWait:
        "A espera é o que mantém isso seguro: alguém com só a sua senha e a sua caixa de entrada não consegue entrar antes.",
    resetWaitingTitle: "Já há uma redefinição aguardando",
    removedOn:
        "O login em duas etapas deste login será removido em {day}, e você o configura de novo no próximo login.",
    adminsWereTold:
        "Todo Admin das suas contas foi avisado, e qualquer um deles pode cancelar. Você também, entrando com um código antes disso.",
    backToCode: "Voltar para o código",
    useRecoveryLead:
        "<recovery>Use um código de recuperação</recovery>, um dos dez que você salvou ao configurar.",
    askAdminLead:
        "Ou peça a um Admin da sua conta para redefinir em Membros. Depois você o configura de novo no próximo login.",
    resetByEmailLead:
        "Ou redefina por e-mail. Enviamos um link para o seu endereço; quando você confirmar, o login em duas etapas é removido depois de 7 dias, e todo Admin das suas contas é avisado. A espera protege sua conta de alguém que tenha só a sua senha.",
    noEmailEither:
        "Se você também não consegue mais entrar no seu e-mail, recupere primeiro o seu endereço de e-mail.",
    emailResetLink: "Me envie um link de redefinição",
    couldNotSend: "Não foi possível enviar. Tente de novo em instantes.",

    linkExpiredTitle: "Este link expirou",
    linkExpiredLead:
        "Ele tinha mais de uma hora, ou já foi usado. Entre e escolha de novo Perdeu seu autenticador? para receber outro.",
    resetIsWaitingTitle: "A redefinição está aguardando",
    resetTwoFactorTitle: "Redefinir o login em duas etapas",
    resetFor:
        "Para <strong>{email}</strong>. O login em duas etapas é removido 7 dias depois que você confirmar, e todo Admin das suas contas é avisado, para que qualquer um deles possa impedir.",
} satisfies Catalog<typeof en>;
