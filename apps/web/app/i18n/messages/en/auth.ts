// Signing up and signing in: the forms, their messages, and two-factor
// sign-in's setup, code and recovery screens.
export default {
    email: "Email",
    password: "Password",
    createAccount: "Create account",
    createAnAccount: "Create an account",
    somethingWrong: "Something went wrong",
    backToSignIn: "Back to sign in",

    // Sign-up.
    signupTitle: "Create your account",
    alreadyHave: "Already have an account? <signin>Sign in</signin>.",
    inviteCode: "Invite code",
    // A self-hosted copy's signup (lib/site.tsx).
    setupCode: "Setup code",
    setupCodeHint: "The server printed it in its log when it started.",
    signupClosed: "Signing up is closed here. Ask an admin of your team for an invitation.",
    runBy: "This copy of AnalyticsTrend is run by {organisation}, which is responsible for your data.",
    accountName: "Account name",
    passwordRule: "Use at least 12 characters.",
    leaveBlank: "Leave this empty",
    productNews: "Send me occasional product news",
    acceptsTerms:
        "Creating an account accepts the <terms>Terms</terms> and the <privacy>privacy policy</privacy>.",
    couldNotCreate: "Could not create the account.",
    tooManySignups:
        "Two accounts have already been created from this network today. Try again tomorrow, or ask a colleague to invite you.",

    // Sign-in.
    signInTitle: "Sign in",
    forgotPassword: "Forgot your password?",
    newHere: "New here? <signup>Create an account</signup>.",
    wrongEmailOrPassword: "Email or password is incorrect",
    passwordChanged: "Your password was changed. Sign in with the new one.",
    tookTooLong: "That took too long. Sign in again.",

    // Forgotten and new passwords.
    forgotTitle: "Reset your password",
    remembered: "Remembered it? <signin>Sign in</signin>.",
    resetSent:
        "If an account uses that address, a link to choose a new password is on its way. It works for one hour. Check your spam folder if it has not arrived in a few minutes.",
    forgotLead:
        "Enter the email you signed up with, and we will send you a link to choose a new password.",
    sendLink: "Send the link",
    enterSignupEmail: "Enter the email address you signed up with",
    newPasswordTitle: "Choose a new password",
    linkExpiredAsk: "Link expired? <request>Request a new one</request>.",
    newPassword: "New password",
    newPasswordRule:
        "Use at least 12 characters. Every device signed in with your old password will be signed out.",
    setNewPassword: "Set new password",
    linkIncomplete:
        "This link is incomplete. Open the link from the email again, or <request>request a new one</request>.",
    resetFailed: "That did not work. Request a new link and try again.",

    // The code.
    codeTitle: "Enter your code",
    useAppCode: "Use a code from the app instead",
    useRecoveryCode: "Use a recovery code instead",
    lostAuthenticator: "Lost your authenticator?",
    recoveryLead:
        "Enter one of the recovery codes you saved when you set up two-factor sign-in. Each works once.",
    codeLead:
        "Open your authenticator app or password manager and enter the 6-digit code for AnalyticsTrend.",
    recoveryCode: "Recovery code",
    code: "Code",
    trustBrowser: "Trust this browser for 30 days",
    trustDescription: "Skip the code here until then. Leave it off on a shared computer.",
    continue: "Continue",

    // Setting up two-factor sign-in.
    setupTitle: "Set up two-factor sign-in",
    setupLead:
        "Every AnalyticsTrend login asks for a code from an authenticator app as well as the password. This takes a minute.",
    scanStep: "<strong>Scan this</strong> with your authenticator app or password manager.",
    qrLabel: "QR code for your authenticator app",
    orEnterKey: "Or enter this key",
    copyKey: "Copy key",
    enterCodeStep: "<strong>Enter the code</strong> it shows.",
    turnOn: "Turn on two-factor sign-in",
    saveCodesTitle: "Save your recovery codes",
    saveCodesLead:
        "If you lose your authenticator, each code signs you in once. This is the only time they are shown.",
    recoveryCodes: "Recovery codes",
    recoveryCodesFile: "AnalyticsTrend recovery codes",
    copy: "Copy",
    download: "Download",
    savedThem: "I have saved them somewhere safe",
    continueToDashboard: "Continue to the dashboard",

    // A lost authenticator.
    checkEmailTitle: "Check your email",
    emailedLead:
        "We sent a link to your email address. Once you confirm it, two-factor sign-in is removed after 7 days, and you set it up again at your next sign-in.",
    emailedAdmins:
        "Every Admin of your accounts is told, and any of them can cancel it. So can you, by signing in with a code before then.",
    emailedWait:
        "The wait is what keeps this safe: someone with only your password and your inbox cannot get in sooner.",
    resetWaitingTitle: "A reset is already waiting",
    removedOn:
        "Two-factor sign-in for this login is removed on {day}, and you set it up again at your next sign-in.",
    adminsWereTold:
        "Every Admin of your accounts was told, and any of them can cancel it. So can you, by signing in with a code before then.",
    backToCode: "Back to the code",
    useRecoveryLead:
        "<recovery>Use a recovery code</recovery>, one of the ten you saved when you set it up.",
    askAdminLead:
        "Or ask an Admin of your account to reset it from Members. You then set it up again at your next sign-in.",
    resetByEmailLead:
        "Or reset it by email. We send a link to your address; once you confirm it, two-factor sign-in is removed after 7 days, and every Admin of your accounts is told. The wait keeps your account safe from someone who has only your password.",
    noEmailEither:
        "If you can no longer get into your email either, recover your email address first.",
    emailResetLink: "Email me a reset link",
    couldNotSend: "That could not be sent. Try again in a moment.",

    // The link in the reset email.
    linkExpiredTitle: "This link has expired",
    linkExpiredLead:
        "It was over an hour old, or already used. Sign in, and choose Lost your authenticator? again for a new one.",
    resetIsWaitingTitle: "The reset is waiting",
    resetTwoFactorTitle: "Reset two-factor sign-in",
    resetFor:
        "For <strong>{email}</strong>. Two-factor sign-in is removed 7 days after you confirm, and every Admin of your accounts is told, so any of them can stop it.",
} as const;
