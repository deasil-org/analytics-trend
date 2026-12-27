import type { Catalog } from "../../catalog.ts";
import type en from "../en/projects.ts";

export default {
    projectIsOne: "Um projeto é um site ou uma extensão de navegador.",
    projectsCount: {
        one: "{count} projeto · últimos 7 dias",
        many: "{count} projetos · últimos 7 dias",
        other: "{count} projetos · últimos 7 dias",
    },
    noProjectsYet: "Ainda não há projetos",
    createFirst: "Crie seu primeiro projeto",
    createFirstLead:
        "Dê um nome, diga se é um site ou uma extensão de navegador, e você recebe uma chave de escrita e um trecho de instalação com a chave já preenchida. Os eventos aparecem aqui segundos depois do primeiro carregamento de página.",
    createAProject: "Criar um projeto",
    noProjectsShared:
        "Nenhum projeto desta conta foi compartilhado com você ainda. Um Admin pode adicionar alguns.",
    backToProjects: "Voltar para seus projetos",
    onePerProduct: "Um projeto por site, extensão ou aplicativo. Você pode criar quantos precisar.",
    roleAskAdmin:
        "Seu papel em {account} é {role}. Peça a um admin o papel Escrita para criar projetos.",
    projectName: "Nome do projeto",
    projectNameHint: "O nome pelo qual sua equipe o conhece. Você pode mudá-lo depois.",
    whatMeasuring: "O que você vai medir?",
    aWebsite: "Um site",
    websiteHint:
        "Visualizações de página, origens e metas, com uma tag script, npm, WordPress ou Google Tag Manager.",
    anExtension: "Uma extensão de navegador",
    extensionHint:
        "Chrome e Firefox, compatível com Manifest V3, com instalações e desinstalações contadas.",
    anApp: "Um aplicativo",
    appHint: "Mobile, desktop, servidor ou jogo, enviando seus eventos via HTTP.",
    createProject: "Criar projeto",
    nextStep: "Em seguida: a chave de escrita do projeto e como instalá-lo.",
    couldNotCreate: "Não foi possível criar o projeto.",
    writeKey: "Chave de escrita",
    public: "Pública",
    copyKey: "Copiar a chave",
    publicByDesign:
        "Pública por design: ela só pode enviar eventos para este projeto, nunca lê-los. É segura em código do lado do cliente. Para trocá-la, vá a <settings>Configurações</settings>.",
    install: "Instalação",
    name: "Nome",
    rename: "Renomear",
    kind: "Tipo",
    created: "Criado em",
    projectId: "ID do projeto",
    rotateConfirm: "Entendo que os eventos enviados com a chave antiga deixarão de ser aceitos",
    rotateKey: "Trocar a chave de escrita",
    rotateNeedsWrite: "Trocar a chave exige o papel Escrita.",
    dataRetention: "Retenção de dados",
    retentionText:
        "Os eventos individuais são mantidos por {days} dias e depois excluídos. Os totais diários e as contagens de usuários ativos são mantidos sem prazo, então seu histórico continua depois que o detalhe expira.",
    exportRaw: "Exportar eventos brutos",
    exportLead:
        "Todos os eventos dos últimos 7, 30 ou 90 dias, em CSV. Cada exportação troca os identificadores de visitantes por tokens que só coincidem dentro do arquivo.",
    days: "Dias",
    downloadRaw: "Baixar eventos brutos",
    deleteProject: "Excluir projeto",
    deleteLead:
        "Excluir {name} remove os eventos, os totais e a chave de escrita dele. Isso não pode ser desfeito.",
    typeToConfirm: "Digite <name>{name}</name> para confirmar",
    deleteThis: "Excluir este projeto",
    nameNotSaved: "Não foi possível salvar esse nome.",
    renamedTo: "Renomeado para {name}.",
    confirmBeforeRotating: "Confirme a alteração antes de trocar a chave.",
    keyNotRotated: "Não foi possível trocar a chave.",
    keyRotated:
        "Chave de escrita trocada. Atualize seu trecho de instalação para continuar enviando eventos.",
    originsNotSaved: "Não foi possível salvar os domínios permitidos.",
    originsSaved: "Domínios permitidos salvos.",
    uninstallPageHeading: "Depois de uma desinstalação",
    uninstallPageLabel: "Abrir esta página",
    uninstallPageHelp:
        "Quando alguém remove a sua extensão, o navegador abre esta página, se a pessoa permitir dados de uso: se ela os desativou, o SDK apaga o link de desinstalação. O AnalyticsTrend conta a desinstalação primeiro e depois envia a pessoa para cá, sem nenhum identificador. Deixe vazio para uma página em branco.",
    uninstallPageSaved: "Página de desinstalação salva.",
    uninstallPageNotSaved: "Não foi possível salvar a página de desinstalação.",
    uninstallPageNeedsWrite: "Só membros que podem alterar o projeto podem escolher esta página.",
    storageHeading: "Armazenamento",
    storageIsOff:
        "O armazenamento está desativado: nada fica guardado nos dispositivos dos visitantes. Um visitante só é reconhecido durante um dia, por isso a retenção, os visitantes novos e recorrentes, e as jornadas e funis que passam da meia-noite não o incluem.",
    storageIsOn:
        "O armazenamento está ativado: o script guarda um ID aleatório no navegador de cada visitante, por isso a retenção e todos os outros relatórios funcionam de um dia para o outro.",
    storageTurnOnEffect:
        'Com o armazenamento ativado, um ID aleatório fica guardado no navegador de cada visitante. Na UE e no Reino Unido, isso costuma exigir antes o consentimento do visitante: dê data-storage="on" só aos visitantes que aceitaram. Cada visitante começa como novo, já que nada estava guardado para reconhecê-lo.',
    storageTurnOffEffect:
        'Os visitantes de antes não podem mais ser ligados a ninguém depois, por isso as coortes de retenção param de crescer a partir de hoje. Tire também data-storage="on" do snippet: o script então apaga o ID antigo do navegador de cada visitante na próxima visita.',
    storageWhenLink: "Quando ativar o armazenamento",
    storageConfirm: "Entendo o que muda",
    storageTurnOn: "Ativar o armazenamento",
    storageTurnOff: "Desativar o armazenamento",
    confirmBeforeStorage: "Confirme a mudança antes de alterar o armazenamento.",
    storageSaved: "Armazenamento salvo.",
    storageNotSaved: "Não foi possível salvar o armazenamento.",
    storageNeedsWrite: "Só membros que podem alterar o projeto podem mudar o armazenamento.",
    storageSnippetStoresId:
        "O snippet deste site ainda guarda um ID. Atualize o script, ou ative o armazenamento nas configurações do projeto.",
    storageSnippetStoresNothing:
        'O armazenamento está ativado, mas o snippet deste site não guarda nada. Adicione data-storage="on" para manter a retenção.',
    originNotAllowed: "Não foi possível permitir essa origem.",
    originAllowed: "{origin} está permitida.",
    typeExactly: "Digite {name} exatamente para excluí-lo.",
    notDeleted: "Não foi possível excluir o projeto.",
    warningUnlisted:
        "Chegaram eventos de {count} domínios: {origins}. Se alguns não forem seus, liste os que são.",
    warningRefused:
        "{count} eventos de {origins} foram recusados. Se algum deles for seu, permita-o.",
    originNone: "Sem origem (não é um navegador)",
    originOther: "Outras origens (além das 50 contadas)",
    originFirefox: "Extensões do Firefox",
    originSafari: "Extensões do Safari",
    allowed: "Permitida",
    allowNamed: "Permitir {origin}",
    allow: "Permitir",
    turnedAway: "Recusados",
    allowedExtensions: "Extensões permitidas",
    allowedDomains: "Domínios permitidos",
    onlyThese: "Só estes podem enviar eventos para este projeto:",
    anySite: "Qualquer site pode enviar eventos para este projeto.",
    limitText:
        "Isso impede que seu trecho seja reutilizado no site de outra pessoa e o tráfego perdido de cópias da sua extensão. Não impede quem envia eventos de um script, porque um script pode dizer que vem de qualquer domínio.",
    extensionIdsLabel: "IDs de extensões permitidas, um por linha",
    domainsLabel: "Domínios permitidos, um por linha",
    extensionIdsHint:
        "O ID de 32 letras do endereço da Chrome Web Store ou do Edge Add-ons. Uma mesma extensão tem um ID diferente em cada loja, então liste os dois.",
    domainsHint:
        "example.com permite esse host. *.example.com permite os subdomínios dele, mas não o próprio example.com. Deixe vazio para aceitar qualquer site.",
    acceptFirefoxSafari: "Aceitar eventos do Firefox e do Safari",
    firefoxSafariHint:
        "Isso deixa entrar qualquer extensão do Firefox ou do Safari, não só a sua, porque os endereços delas mudam a cada instalação.",
    save: "Salvar",
    seenCaption: "De onde vieram os eventos nos últimos 30 dias",
    origin: "Origem",
    events: "Eventos",
    lastSeen: "Visto pela última vez",
    status: "Status",
    installWith: "Instalar com",
    npmPackage: "Pacote npm",
    scriptTag: "Tag script",
    webGuide: "Guia de instalação para sites",
    chromeGuide: "Guia de instalação para Chrome",
    firefoxGuide: "Guia de instalação para Firefox",
    installPackage: "Instale o pacote",
    copyCommand: "Copiar o comando",
    addToSite: "Adicione ao seu site",
    addToBackground: "Adicione ao seu script em segundo plano",
    copyCode: "Copiar o código",
    singlePageApp:
        'Um aplicativo de página única? Adicione <code>pageViews: "history"</code> ao <code>init</code> e as mudanças de rota contam como visualizações de página.',
    callInitBackground:
        "Chame initBackground no nível superior do script em segundo plano, antes de qualquer await.",
    checkItWorks: "Confira se funciona",
    loadAPage: "Carregue uma página do seu site.",
    runYourApp: "Execute seu aplicativo.",
    openExtension: "Abra sua extensão.",
    firstEventAppears: "O primeiro evento aparece em Atividade recente em segundos.",
    sendFromApp: "Envie eventos do seu aplicativo",
    anyApp: 'Qualquer aplicativo que consiga enviar uma requisição HTTP: mobile, desktop, servidor ou jogo. Mantenha um id aleatório por usuário, e defina <code>"location": false</code> quando um servidor enviar em nome de um usuário.',
    appGuide: "Guia de instalação para aplicativos",
    addTag: "Adicione a tag a todas as páginas",
    copyTag: "Copiar a tag",
    inTheHead:
        "No <code>{head}</code>. Ela conta uma visualização de página ao carregar e a cada mudança de rota, por conta própria. Mantenha a versão fixa: o hash de integridade só corresponde a este arquivo.",
    declareManifest: "Declare no seu manifesto",
    copyManifest: "Copiar o manifesto",
    mergeManifest:
        "Junte isto ao seu <code>manifest.json</code>. Troque o id pelo seu, como <code>name@yourdomain.com</code>: o Firefox precisa de um que nenhum outro complemento use. <code>storage</code> é a única permissão de que o SDK precisa. O Firefox pergunta na instalação se a pessoa quer compartilhar estatísticas, e o SDK não envia nada sem concordância.",
    preferScript: "Prefere uma tag script?",
    useScript: "Usar a tag script",
    // Installing from a platform.
    platformGuide: "Guia de instalação do {platform}",
    installPlugin: "Instale o plugin",
    wordpressUpload:
        "Baixe o zip do plugin na <link>versão mais recente</link>. No WordPress, vá em Plugins → Adicionar novo plugin → Enviar plugin, escolha o arquivo e depois Instalar agora e Ativar.",
    wordpressFromStore:
        "No WordPress, vá em Plugins → Adicionar novo plugin, pesquise AnalyticsTrend e escolha Instalar agora e Ativar.",
    wordpressUploadInstead: "Ou envie o zip da <link>versão mais recente</link>.",
    pasteKey: "Cole a sua chave de escrita",
    wordpressPasteKey:
        "Vá em Configurações → AnalyticsTrend, cole esta chave e salve. Administradores e editores conectados não são contados, então confira numa janela anônima.",
    addTemplate: "Adicione o modelo",
    gtmImport:
        "Baixe o <link>template.tpl</link>. No Tag Manager, vá em Modelos → Modelos de tag → Novo, abra o menu ⋮, escolha Importar, selecione o arquivo e salve.",
    gtmFromGallery:
        "No Tag Manager, vá em Modelos → Modelos de tag → Pesquisar na galeria, pesquise AnalyticsTrend e adicione ao seu espaço de trabalho.",
    gtmImportInstead: "Ou importe o <link>template.tpl</link> manualmente.",
    addGtmTag: "Adicione a tag",
    gtmTag: "Vá em Tags → Nova e escolha AnalyticsTrend. Cole esta chave, defina o acionador Inicialização - Todas as páginas e envie o contêiner.",
    addWebflowApp: "Adicione o app do AnalyticsTrend",
    webflowFromApp:
        "No Webflow, abra o painel Apps, encontre o AnalyticsTrend no Marketplace e instale no seu site. Ele pede esta chave, adiciona o script a todas as páginas e o remove se você desinstalar o app.",
    webflowPaidPlan:
        "No Webflow, o código personalizado exige um plano de site pago ou um plano de workspace pago.",
    publishSite: "Publique o seu site",
    webflowPublish:
        "O código personalizado só roda no site publicado, então publique antes de conferir.",
    ghostHead: "No Ghost Admin, vá em Settings → Code injection, cole isto em Site header e salve.",
    usingFramework: "Usa um framework?",
    codeLanguage: "Linguagem",
    codeOf: "Código {language}",
    fullExample:
        "<link>Veja o exemplo completo em {language}</link>, com a fila e as novas tentativas, no GitHub.",
    trend14: "Tendência de 14 dias",
    trendOf: "Tendência de {name}",
    finishSetup: "Concluir a instalação",
    // Importing history.
    importHistory: "Importar histórico",
    importPanelLead:
        "Traga seu histórico do Google Analytics, do Plausible ou do Fathom, para que seus gráficos continuem de onde ele parou.",
    importNone: "Nada foi importado ainda.",
    importSourceGa4: "Google Analytics",
    importSourcePlausible: "Plausible",
    importSourceFathom: "Fathom",
    importDays: "de {from} a {to}",
    importQueued: "Aguardando para começar",
    importRunning: "Importando, {percent} concluído",
    importDone: "Importado",
    importFailed: "Interrompido",
    importWithheld: "O Google omitiu alguns números pequenos para proteger a privacidade.",
    importDelete: "Excluir",
    importDeleted: "A importação foi excluída, junto com seus dias.",
    importNotDeleted: "Não foi possível excluir a importação.",
    importWhatTitle: "O que é importado",
    importCarries:
        "Visitantes, visualizações de página, visitas, taxa de rejeição e duração das visitas; páginas e páginas de entrada; canais, fontes e campanhas; países, regiões, dispositivos e idiomas; e o total diário de cada evento.",
    importNotCarried:
        "Funis, jornadas, retenção, versões e receita não podem ser importados, nem nada sobre uma pessoa: os totais das outras ferramentas não os trazem.",
    importNumbers:
        "Os dias importados são totais diários somados. Um visitante que veio em vários dias importados conta uma vez por dia, então um período de dias importados mostra mais visitantes do que a outra ferramenta. Os dias são os do fuso horário da outra ferramenta.",
    importStops:
        "O histórico termina na véspera do primeiro evento deste projeto, para que nenhum dia seja contado duas vezes.",
    importFree: "As importações são grátis e nunca contam para os seus eventos do mês.",
    importGoogleLead:
        "Entre com o Google e escolha uma propriedade do GA4. O AnalyticsTrend a lê uma vez e depois esquece o acesso.",
    importGoogleButton: "Entrar com o Google",
    importGoogleOff: "Ainda não disponível neste servidor.",
    importProperty: "Propriedade do GA4",
    importHostname: "Site a importar",
    importHostnameLead: "Esta propriedade viu mais de um site. Escolha o que este projeto mede.",
    importFirstDay: "Primeiro dia a importar",
    importFirstDayHint: "Deixe vazio para importar tudo o que houver.",
    importStart: "Começar a importação",
    importPlausibleLead:
        "No Plausible, abra as configurações do site, depois Imports & Exports, e escolha a exportação em CSV. Envie aqui o arquivo zip que ele manda, de até 50 MB.",
    importFile: "Arquivo de exportação (.zip)",
    importUpload: "Enviar e importar",
    importHostnames:
        "Esta exportação tem mais de um site ({hostnames}), e eles foram importados juntos.",
    importFathomLead:
        "Cole um token de API do Fathom (Settings, depois API) com acesso de leitura. Ele só fica guardado enquanto a importação roda, e cada solicitação dela conta para as suas visualizações de página no Fathom.",
    importToken: "Token de API",
    importConnect: "Conectar",
    importSite: "Site do Fathom",
    importOverlap: "Estes dias se sobrepõem à sua importação do {source}. Substituí-la?",
    importReplace: "Substituir",
    importReplaceUpload: "Substituir uma importação com a qual estes dias se sobrepõem",
    importStarted:
        "A importação começou. Ela roda em segundo plano, e cada admin recebe um e-mail quando terminar.",
    importBack: "Voltar às configurações",
    importChoose: "Escolha uma propriedade",
    importGoogleRefused: "O Google não deu acesso, então nada foi importado. Tente de novo.",
    importDeleteNamed: "Excluir a importação do {source}",
    importTooLarge:
        "Este arquivo passa de 50 MB. Exporte um período menor do Plausible e envie cada parte.",
    importTruncated:
        "O Fathom devolve no máximo {rows} linhas por dia, então nos dias mais movimentados faltam as menores páginas ou fontes.",
    // The Webflow app's page; each refusal as the API words it.
    webflowPageTitle: "Adicionar o AnalyticsTrend ao Webflow",
    webflowAddTitle: "Adicionar o AnalyticsTrend a {site}",
    webflowPasteLead:
        "Cole a chave de escrita do seu projeto de site. Ela fica na página de instalação do projeto no AnalyticsTrend e começa com wk_.",
    webflowKeyLabel: "Chave de escrita",
    webflowAdd: "Adicionar a todas as páginas",
    webflowLinkEvents: "Contar cliques em links para outros sites e downloads de arquivos",
    webflowInstalledTitle: "O AnalyticsTrend está em {site}",
    webflowInstalledWith: "Adicionado com <code>{key}</code>.",
    webflowInstalledLinks:
        "Ele também conta cliques em links para outros sites e downloads de arquivos.",
    webflowChange: "Trocar",
    webflowRemove: "Remover",
    webflowDoneTitle: "Adicionado a todas as páginas",
    webflowDoneLead:
        "Publique seu site no Webflow para começar a contar: o código personalizado só roda no site publicado. Para alterar ou remover depois, abra o app de novo pelo painel Apps do seu site.",
    webflowRemovedTitle: "Removido de todas as páginas",
    webflowRemovedLead:
        "Publique seu site no Webflow para tirar o script do site no ar. O AnalyticsTrend não tem mais acesso ao seu site.",
    webflowExpiredTitle: "Abra o app de novo no Webflow",
    webflowExpiredLead:
        "Esta página pode alterar seu site por uma hora depois que o Webflow envia você para cá. Abra o app pelo painel Apps do seu site para voltar.",
    webflowOffTitle: "Não é possível adicionar pelo Webflow",
    webflowRefusedTitle: "Não foi possível conectar ao Webflow",
    webflowOffRefusal:
        "No momento não é possível adicionar o AnalyticsTrend pelo Webflow. Tente de novo mais tarde ou escreva para info@analyticstrend.com.",
    webflowRefusedRefusal:
        "O Webflow não deu acesso ao seu site. Abra de novo o app do AnalyticsTrend no Webflow e permita o acesso.",
    webflowOneSiteRefusal:
        "O Webflow deu acesso a mais de um site. Abra o app de novo e permita o acesso a um site só.",
    webflowExpiredRefusal:
        "Esta conexão com o Webflow terminou. Abra de novo o app do AnalyticsTrend no Webflow.",
    webflowBadKeyRefusal:
        "Isso não é uma chave de escrita. Copie-a da página de instalação do seu projeto no AnalyticsTrend: ela começa com wk_ seguido de 32 letras e números.",
    webflowNotWebsiteRefusal:
        "Essa chave de escrita é de um projeto de extensão ou de app. Cole a chave de um projeto de site.",
    webflowNoProjectRefusal:
        "Nenhum projeto tem essa chave de escrita. Confira se você a copiou inteira.",
    webflowFailedRefusal: "O Webflow não aceitou a mudança. Tente de novo daqui a pouco.",
    webflowRateRefusal: "Tentativas demais desta rede nesta hora. Tente mais tarde.",
} satisfies Catalog<typeof en>;
