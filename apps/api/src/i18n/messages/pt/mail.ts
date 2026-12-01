import type { Catalog } from "../../catalog.ts";
import type en from "../en/mail.ts";

export default {
    "frame.buttonNotWorking": "O botão não funciona? Cole este link no seu navegador:",
    "frame.sentBy": "Enviado pelo AnalyticsTrend",
    "frame.because": "Você recebe este e-mail porque {because}.",
    "frame.turnOff": "Desativar",
    "frame.chooseEmails": "Escolher seus e-mails",
    "late.preview": "Desculpe, este e-mail nunca chegou até você.",

    "confirmation.subject": "Confirme seu e-mail no AnalyticsTrend",
    "confirmation.title": "Confirme seu e-mail",
    "confirmation.preview": "Confirme em até 7 dias para convidar pessoas.",
    "confirmation.created": "Alguém criou um login do AnalyticsTrend com este endereço.",
    "confirmation.createdLate":
        "Um login do AnalyticsTrend foi criado com este endereço em {day}, mas o e-mail nunca chegou até você. Desculpe por isso.",
    "confirmation.ifYou": "Se foi você, confirme em até 7 dias.",
    "confirmation.button": "Confirmar meu e-mail",
    "confirmation.until": "Até lá, você pode usar o painel, mas não pode convidar ninguém.",
    "confirmation.notYou": "Se não foi você, ignore este e-mail.",

    "reset.subject": "Redefina sua senha do AnalyticsTrend",
    "reset.title": "Redefina sua senha",
    "reset.previewHour": "O link funciona durante a próxima hora.",
    "reset.previewDay": "O link funciona durante as próximas 24 horas.",
    "reset.asked": "Alguém pediu para redefinir a senha desta conta do AnalyticsTrend.",
    "reset.withinHour": "Para escolher uma nova senha, abra este link na próxima hora.",
    "reset.withinDay": "Para escolher uma nova senha, abra este link nas próximas 24 horas.",
    "reset.askedLate":
        "Alguém pediu para redefinir a senha desta conta do AnalyticsTrend em {day}, mas o e-mail nunca chegou até você. Desculpe por isso.",
    "reset.stillNeed":
        "Se você ainda precisar, abra este link nas próximas 24 horas para escolher uma nova senha.",
    "reset.button": "Escolher uma nova senha",
    "reset.notYou":
        "Se não foi você, ignore este e-mail. Sua senha não mudou, e o link para de funcionar sozinho.",
    "reset.notYouLate":
        "Se você já resolveu isso, ou se não foi você, ignore este e-mail. Sua senha não mudou, e o link para de funcionar sozinho.",

    "twoFactor.wasReset": "Seu login em duas etapas foi redefinido",
    "twoFactor.setUpAgain":
        "No seu próximo login, depois da senha, você vai configurar um app autenticador de novo.",
    "twoFactor.adminReset.lead":
        "Um Admin de {account} redefiniu o login em duas etapas deste login do AnalyticsTrend, e você foi desconectado em todos os lugares.",
    "twoFactor.adminReset.note":
        "Se você não esperava isso, pergunte aos Admins dessa conta por quê.",
    "twoFactor.link.subject": "Redefina o login em duas etapas do AnalyticsTrend",
    "twoFactor.link.heading": "Perdeu seu autenticador?",
    "twoFactor.link.lead":
        "Alguém entrou neste login do AnalyticsTrend com a senha e disse que o autenticador foi perdido.",
    "twoFactor.link.how":
        "Para redefinir o login em duas etapas, abra este link na próxima hora. A redefinição então espera 7 dias antes de valer, e os Admins das suas contas são avisados, para que qualquer um deles possa impedi-la.",
    "twoFactor.link.button": "Redefinir o login em duas etapas",
    "twoFactor.link.note":
        "Se não foi você, ignore este e-mail e troque sua senha: outra pessoa a conhece.",
    "twoFactor.scheduled.subject": "O login em duas etapas de {login} será redefinido em {day}",
    "twoFactor.scheduled.heading": "Uma redefinição em duas etapas está aguardando",
    "twoFactor.scheduled.lead":
        "{login} disse que perdeu o autenticador e pediu para redefinir o login em duas etapas. Ele será removido em {day}, e a pessoa vai configurá-lo de novo no próximo login.",
    "twoFactor.scheduled.cancel": "Se isso não parece certo, cancele em Membros antes disso.",
    "twoFactor.scheduled.button": "Abrir Membros",
    "twoFactor.cancelled.subject": "Sua redefinição em duas etapas foi cancelada",
    "twoFactor.cancelled.lead":
        "A redefinição do login em duas etapas que estava aguardando para este login do AnalyticsTrend foi cancelada, por um login com um código válido ou por um Admin da sua conta.",
    "twoFactor.cancelled.nothing": "Nada mudou: entre com seu autenticador como antes.",
    "twoFactor.done.subjectFor": "O login em duas etapas de {login} foi redefinido",
    "twoFactor.done.heading": "O login em duas etapas foi redefinido",
    "twoFactor.done.leadFor":
        "O login em duas etapas de {login} foi redefinido. A pessoa vai configurá-lo de novo no próximo login.",
    "twoFactor.done.lead":
        "O login em duas etapas deste login do AnalyticsTrend foi redefinido, e você foi desconectado em todos os lugares.",

    "domainDecision.approved.subject": "{domain} está verificado para {account}",
    "domainDecision.approved.title": "{domain} está verificado",
    "domainDecision.approved.preview": "{account} agora é uma organização.",
    "domainDecision.approved.lead":
        "Um operador do AnalyticsTrend aprovou {domain}, então {account} agora é uma organização.",
    "domainDecision.approved.external":
        "Membros e convites em qualquer outro endereço são marcados como Externo.",
    "domainDecision.declined.subject": "{domain} não foi aprovado para {account}",
    "domainDecision.declined.title": "{domain} não foi aprovado",
    "domainDecision.declined.preview": "{domain} para {account}",
    "domainDecision.declined.lead":
        "Um operador do AnalyticsTrend recusou {domain} para {account}, por este motivo:",
    "domainDecision.declined.dns":
        "Você ainda pode verificá-lo sem aprovação publicando o registro DNS dele.",
    "domainDecision.button": "Abrir Domínios",

    "invitation.subject": "Entre em {account} no AnalyticsTrend",
    "invitation.title": "Entre em {account}",
    "invitation.previewRead": "{inviter} convidou você, com acesso de Leitura.",
    "invitation.previewWrite": "{inviter} convidou você, com acesso de Escrita.",
    "invitation.previewAdmin": "{inviter} convidou você, com acesso de Admin.",
    "invitation.leadRead":
        "{inviter} convidou você para {account} no AnalyticsTrend, com acesso de Leitura, para ver todos os relatórios.",
    "invitation.leadWrite":
        "{inviter} convidou você para {account} no AnalyticsTrend, com acesso de Escrita, para ver todos os relatórios e criar projetos.",
    "invitation.leadAdmin":
        "{inviter} convidou você para {account} no AnalyticsTrend, com acesso de Admin, para ver todos os relatórios, criar projetos e gerenciar a conta e seus membros.",
    "invitation.within": "Para aceitar, abra este link em até 7 dias.",
    "invitation.button": "Aceitar o convite",
    "invitation.once":
        "Ele funciona uma vez, e só para {email}. Se você ainda não tem um login do AnalyticsTrend, vai escolher uma senha ao abri-lo.",
    "invitation.notExpecting":
        "Se você não esperava isso, ignore este e-mail. Nada acontece a menos que você abra o link.",

    "billing.page": "Cobrança",
    "billing.button": "Abrir Cobrança",
    "billing.keep":
        "Seus projetos e chaves de escrita continuam, então as mesmas instalações seguem apontando para eles.",
    "billing.again": "Escolha um plano e a coleta recomeça nos mesmos projetos.",
    "billing.trialEnding.title": "O teste grátis de {account} termina em {day}",
    "billing.trialEnding.lead":
        "O teste grátis de {account} termina em {day}. Escolha um plano em Cobrança para continuar coletando eventos.",
    "billing.trialEnding.time":
        "Depois do teste tudo continua funcionando por 30 dias, então há tempo para decidir.",
    "billing.trialEnded.title": "O teste grátis de {account} terminou",
    "billing.trialEnded.lead":
        "O teste grátis de {account} terminou sem um plano. Tudo continua funcionando até {day}.",
    "billing.trialEnded.after":
        "Depois disso, novos eventos não são mais guardados. Escolha um plano em Cobrança para continuar coletando.",
    "billing.stopped.title": "{account} parou de coletar eventos",
    "billing.stopped.lead": "{account} não tem plano, então novos eventos não são mais guardados.",
    "billing.stopped.kept":
        "Seus relatórios mantêm tudo o que foi coletado até agora. Escolha um plano e a coleta recomeça nos mesmos projetos.",
    "billing.stopped.removal": "Se nenhum plano for escolhido, os dados serão removidos em {day}.",
    "billing.finalWarning.title": "Os dados de {account} serão removidos em {day}",
    "billing.finalWarning.lead":
        "{account} ainda não tem plano, então seus eventos e relatórios serão removidos em {day}.",
    "billing.finalWarning.before": "Escolha um plano antes disso para manter tudo.",
    "billing.removed.title": "Os dados de {account} foram removidos",
    "billing.removed.lead":
        "{account} ficou 60 dias sem plano, então seus eventos e relatórios foram removidos.",
    "billing.welcomeBack.title": "{account} ainda está enviando eventos",
    "billing.welcomeBack.lead":
        "Ainda estão chegando eventos de {account}, mas ela não tem plano, então eles não são guardados.",
    "billing.welcomeBack.again":
        "Escolha um plano e a coleta recomeça nos mesmos projetos, sem precisar reinstalar nada.",
    "billing.paymentFailed.title": "Um pagamento de {account} não foi aprovado",
    "billing.paymentFailed.lead":
        "O último pagamento do plano de {account} não foi aprovado. Nada mudou ainda.",
    "billing.paymentFailed.card":
        "Atualize o cartão em Cobrança. O provedor de pagamento vai tentar de novo.",

    "usage.page": "Plano e uso",
    "usage.button": "Abrir Plano e uso",
    "usage.paused.title": "{account} pausou a coleta de eventos",
    "usage.paused.trialLead":
        "{account} enviou {events} eventos este mês, além dos {pause} em que o teste grátis pausa a coleta.",
    "usage.paused.planLead":
        "{account} enviou {events} eventos este mês, além dos {pause} em que o plano {plan} pausa a coleta.",
    "usage.paused.trialUntil":
        "Novos eventos não são guardados até {day}. Tudo o que já foi coletado é mantido.",
    "usage.paused.planUntil":
        "Novos eventos não são guardados até {day}, ou até a conta mudar para um plano maior. Tudo o que já foi coletado é mantido.",
    "usage.over.title": "{account} passou dos eventos do plano {plan}",
    "usage.over.lead":
        "{account} enviou {events} eventos este mês, mais do que os {limit} que o plano {plan} inclui.",
    "usage.over.still":
        "Os eventos continuam sendo coletados até {pause}. Depois disso, a coleta pausa até {day}, ou até a conta mudar para um plano maior.",
    "usage.over.fits":
        "Também passou no mês passado. Neste ritmo, o plano {fits} serve, com {fitsEvents} eventos por mês.",
    "usage.over.largest":
        "Também passou no mês passado, e usa mais do que os {largest} eventos por mês que o maior plano inclui.",
    "usage.near.title": "{account} usou 80% dos eventos deste mês",
    "usage.near.lead":
        "{account} enviou {events} eventos este mês, 80% dos {limit} que o plano {plan} inclui.",
    "usage.near.nothing":
        "Nada muda por enquanto. Depois de {limit}, os eventos continuam sendo coletados até {pause}, e então a coleta pausa até {day}.",

    "kind.web": "Site",
    "kind.extension": "Extensão de navegador",
    "kind.app": "Aplicativo",
    "kindText.web": "site",
    "kindText.extension": "extensão de navegador",
    "kindText.app": "aplicativo",
    "duration.hours": { one: "{count} hora", many: "{count} horas", other: "{count} horas" },
    "duration.days": { one: "{count} dia", many: "{count} dias", other: "{count} dias" },
    "duration.both": "{days} e {hours}",

    "noEvents.because": "o alerta de falta de eventos está ativado para você em {account}",
    "noEvents.subject": "Nenhum evento de {project} há 24 horas",
    "noEvents.title": "Nenhum evento de {project}",
    "noEvents.preview": "Nenhum evento desde {when}.",
    "noEvents.lead": "{project}, em {account}, não recebe nenhum evento desde {when}.",
    "noEvents.causes":
        "Antes disso, recebia eventos a cada poucos dias. As causas mais comuns são uma versão que parou de enviar, uma chave de escrita trocada sem atualizar a instalação, ou uma página removida de uma loja.",
    "noEvents.button": "Ver os últimos eventos",
    "noEvents.eventsPage": "Os últimos eventos",
    "noEvents.setup": "Configuração e chave de escrita",
    "noEvents.onceMore": "Você vai receber mais um aviso, quando os eventos voltarem a chegar.",
    "resumed.subject": "Os eventos voltaram a chegar para {project}",
    "resumed.title": "Os eventos voltaram a chegar",
    "resumed.preview": "Depois de {duration} sem nenhum.",
    "resumed.lead":
        "{project}, em {account}, voltou a receber eventos, depois de {duration} sem nenhum.",
    "resumed.button": "Abrir a visão geral de {project}",
    "resumed.overviewPage": "A visão geral",

    "spike.because": "o alerta de pico de tráfego está ativado para você em {account}",
    "spike.subjectVisitors": {
        one: "{project} tem {count} visitante hoje, {times} vezes o seu dia normal",
        many: "{project} tem {count} visitantes hoje, {times} vezes o seu dia normal",
        other: "{project} tem {count} visitantes hoje, {times} vezes o seu dia normal",
    },
    "spike.subjectUsers": {
        one: "{project} tem {count} usuário hoje, {times} vezes o seu dia normal",
        many: "{project} tem {count} usuários hoje, {times} vezes o seu dia normal",
        other: "{project} tem {count} usuários hoje, {times} vezes o seu dia normal",
    },
    "spike.titleVisitors": {
        one: "{project} tem {count} visitante hoje",
        many: "{project} tem {count} visitantes hoje",
        other: "{project} tem {count} visitantes hoje",
    },
    "spike.titleUsers": {
        one: "{project} tem {count} usuário hoje",
        many: "{project} tem {count} usuários hoje",
        other: "{project} tem {count} usuários hoje",
    },
    "spike.leadVisitors": {
        one: "{project}, em {account}, teve {count} visitante até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
        many: "{project}, em {account}, teve {count} visitantes até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
        other: "{project}, em {account}, teve {count} visitantes até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
    },
    "spike.leadUsers": {
        one: "{project}, em {account}, teve {count} usuário até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
        many: "{project}, em {account}, teve {count} usuários até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
        other: "{project}, em {account}, teve {count} usuários até agora hoje, em UTC: {times} vezes o seu dia normal de {usual} nas últimas quatro semanas.",
    },
    "spike.preview": "{times} vezes o seu dia normal.",
    "spike.cameFrom": "De onde vieram: {list}.",
    "spike.landed": "Onde chegaram: {list}.",
    "spike.button": "Ver hoje no painel",
    "spike.dashboardPage": "Hoje no painel",
    "spike.bots":
        "Um pico que surge do nada também pode ser tráfego automatizado. Você vai receber no máximo um aviso por dia.",

    "weekly.because": "você ativou o relatório semanal de {account}",
    "weekly.subject": "{account}: sua semana no AnalyticsTrend",
    "weekly.title": "Sua semana em {account}",
    "weekly.preview": {
        one: "{count} projeto, {range}",
        many: "{count} projetos, {range}",
        other: "{count} projetos, {range}",
    },
    "weekly.range": "de {from} a {to}",
    "weekly.textHeading": "{account}, a semana {range}",
    "weekly.days": "dias em UTC, como no seu painel",
    "weekly.quiet": "Nenhum evento nesta semana.",
    "weekly.visitors": "Visitantes",
    "weekly.users": "Usuários",
    "weekly.events": "Eventos",
    "weekly.topEvents": "Principais eventos",
    "weekly.topSources": "Principais origens",
    "weekly.installs": "Instalações",
    "weekly.installsApp": "Instalações (primeiras aberturas)",
    "weekly.uninstalls": "Desinstalações",
    "weekly.same": "igual à semana anterior",
    "weekly.up": "{percent} a mais que na semana anterior",
    "weekly.down": "{percent} a menos que na semana anterior",
    "weekly.open": "Abrir a semana de {project} →",
    "weekly.direct": "Direto",
    // An import's end, to every Admin of the account.
    "import.source.ga4": "Google Analytics",
    "import.source.plausible": "Plausible",
    "import.source.fathom": "Fathom",
    "import.done.subject": "Seu histórico do {source} já está em {project}",
    "import.done.heading": "Histórico importado",
    "import.done.lead":
        "O AnalyticsTrend importou o histórico de {project} do {source}, de {from} a {until}. Ele aparece em todos os relatórios, sombreado e marcado com a origem.",
    "import.done.numbers":
        "Os dias importados são totais diários somados, então os visitantes de vários dias importados somam mais do que o {source} mostra para os mesmos dias.",
    "import.done.withheld":
        "O Google omitiu alguns números pequenos para proteger a privacidade, então faltam algumas linhas do histórico importado.",
    "import.button": "Abrir a importação",
    "import.failed.subject": "A importação do {source} para {project} não terminou",
    "import.failed.heading": "A importação parou",
    "import.failed.importSignedOut":
        "O {source} deixou de permitir que o AnalyticsTrend lesse os dados, então nada foi guardado. Entre de novo e comece a importação outra vez.",
    "import.failed.importQuota":
        "O {source} pediu muitas vezes que fôssemos mais devagar e a importação não pôde terminar, então nada foi guardado. Tente mais tarde.",
    "import.failed.importInterrupted":
        "Uma atualização do AnalyticsTrend interrompeu a importação, então nada foi guardado. Envie o arquivo de novo.",
    "import.failed.importFailed":
        "Algo deu errado ao ler do {source}, então nada foi guardado. Tente mais tarde.",
    "import.failed.importNoDays":
        "O {source} não tinha nada para os dias pedidos, então nada foi importado. Confira a propriedade ou o site, ou escolha um primeiro dia anterior.",
} satisfies Catalog<typeof en>;
