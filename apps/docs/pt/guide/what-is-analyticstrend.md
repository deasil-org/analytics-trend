---
description: "O que é o AnalyticsTrend: análise de produto focada em privacidade para sites, extensões e aplicativos, com eventos, funis e retenção, sem cookies."
source: 71cb03ca89b55af4
---

# O que é o AnalyticsTrend

Análise de produto focada em privacidade para sites, extensões de navegador e aplicativos
móveis, de desktop e de servidor. Ela responde o que as pessoas realmente fazem no seu produto,
os caminhos que seguem e quantas voltam, sem coletar nada sobre quem elas são. Um site instala
o SDK web ou uma única tag script, uma extensão de navegador instala o SDK de extensão, e um
aplicativo iOS, Android, de desktop, de servidor ou um jogo envia os mesmos eventos por HTTP, sem
SDK: veja [Instalar em um aplicativo](/pt/guide/install-app). Todos enviam para o mesmo painel,
então um produto e o site que o vende podem ficar na mesma conta.

## Por que não uma ferramenta de análise genérica {#why-not-a-general-analytics-tool}

Dois motivos, e o primeiro só vale para extensões. Um snippet de análise convencional carrega
mais JavaScript dos servidores do fornecedor em tempo de execução, o que é execução de código
remoto. O Manifest V3 do Chrome proíbe isso de vez, e os revisores de complementos da Mozilla
rejeitam manualmente. Uma extensão que inclui um não é só mais lenta para ser aprovada: ela é
rejeitada, e o motivo muitas vezes é informado em termos que não nomeiam a causa.

Este SDK é um pacote que você inclui no build. Nada é buscado em tempo de execução.

O segundo motivo vale para os dois. Ferramentas de análise genéricas identificam as pessoas —
com um cookie, uma impressão digital do dispositivo ou os dois —, e é isso que coloca um banner
de cookies em um site e faz os revisores lerem duas vezes a declaração de privacidade de uma
extensão. Aqui nada identifica ninguém, e não há cookies. Por padrão, um site nem guarda nada no
dispositivo. Uma extensão ou um aplicativo, ou um site com o armazenamento ativado, guarda o
identificador aleatório descrito abaixo, e em alguns lugares, entre eles a UE, isso pode exigir
consentimento por si só; veja [Quando ativar o armazenamento](/pt/guide/storage) e [Análise sem
cookies](/pt/articles/cookieless-analytics).

## O que ele coleta {#what-it-collects}

- Em um site, por padrão, nenhum identificador: cada visitante é contado por um hash do segredo
  do dia, do projeto, do endereço IP e do User-Agent. O segredo é apagado quando o dia termina,
  então um visitante só é conhecido durante um dia e não pode ser seguido para outro dia nem
  para outro site. Veja [Quando ativar o armazenamento](/pt/guide/storage).
- Em uma extensão ou um aplicativo, ou em um site com o armazenamento ativado, um identificador
  aleatório gerado na primeira execução e guardado no seu próprio armazenamento. Ele não é
  derivado de nada sobre o dispositivo ou a pessoa e é só seu, então não pode ser cruzado com
  nenhuma outra extensão ou site.
- Os nomes de eventos que você escolhe enviar, com as propriedades que anexar.
- Um país, obtido do endereço IP da requisição, depois do que o endereço é descartado em vez de
  armazenado. Em 21 países ele também registra a região: um estado, província ou território de
  uma lista fixa. Nunca uma cidade. As únicas cidades que aparecem são as poucas que são estados
  ou províncias por si só, como Washington, D.C., Berlim ou Cidade do México. Os países são
  Argentina, Austrália, Áustria, Bélgica, Brasil, Canadá, Dinamarca, França, Alemanha, Índia,
  Irlanda, Itália, Japão, México, Países Baixos, Noruega, Polônia, Espanha, Suécia, Reino Unido
  e Estados Unidos. Em todos os outros lugares, só o país.
- A família do navegador, a família do sistema operacional e o tipo de dispositivo, como Firefox
  no Android em um celular, lidos do User-Agent da requisição, que depois é descartado. Um
  aplicativo nativo, cujo User-Agent não nomeia nenhum deles, declara ele mesmo a família do
  sistema operacional e o tipo de dispositivo, das mesmas listas. Nunca uma versão: cada detalhe
  a mais tornaria um navegador mais fácil de distinguir.
- O idioma em que o navegador pede as páginas, como idioma principal, por exemplo português, lido
  do cabeçalho Accept-Language da requisição, que depois é descartado. Nunca a parte da região
  (o BR de pt-BR) nem o resto da lista de preferências.
- A versão da sua extensão, site ou aplicativo, quando uma é enviada: uma extensão envia a versão
  do seu manifesto. É o seu próprio número de versão, nunca nada sobre o dispositivo ou a
  pessoa.

De um aplicativo, o nome de cada tela que ele mostra, como o aplicativo a chama, quando envia um
`screen_view`: nunca nada sobre a pessoa.

O tráfego de robôs de buscadores e de navegadores sem interface é descartado antes de ser
armazenado, então nunca conta como visitante. Nos sites, um navegador que envia Global Privacy
Control não é contado de forma alguma, a menos que você desative isso. As extensões também o
respeitam, onde o navegador deixa uma extensão ver o sinal.

Nos sites, a partir do `@analyticstrend/web` 0.2.0, o SDK também registra de onde veio uma
visita e entre quais páginas ela passou, para que as origens de tráfego e o fluxo de páginas
funcionem sem você escrever código:

- O **nome do host** do site de referência — `thatblog.com`, nunca uma URL completa. Os
  navegadores, de qualquer forma, só enviam o nome do host entre origens.
- Os parâmetros de campanha da URL de entrada: `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_content`, `utm_term`, e `ref` ou `source`.
- O **nome** de um parâmetro de clique de anúncio (`gclid`, `msclkid`, `fbclid`) quando há um —
  nunca o seu valor, que é um token de cada clique e não diz nada útil sobre a origem.
- O caminho da página atual e, em uma visualização de página, o caminho da página anterior.
- A partir do 0.6.0, quanto tempo uma página ficou visível: um número de milissegundos, enviado
  quando a página é ocultada ou fechada, ou quando uma aplicação de página única passa para
  outra página. Ele não carrega identidade além da que todo evento já tem, e é a partir dele que
  a duração da visita e a taxa de rejeição são contadas. Nunca de uma extensão.

Só esses nomes de parâmetros são lidos. O resto da query string nunca é olhado, o que importa
porque query strings costumam carregar endereços de e-mail e tokens de uso único. Se você
preferir não ter nada disso, `init({ autoCapture: false })` desativa tudo; veja a
[referência do SDK web](/pt/reference/web-sdk#what-is-captured-automatically).

A partir do 0.5.0, um site também pode ativar os eventos de link, cada um desativado até que o
faça: o **nome do host** de outro site para onde um visitante segue um link, nunca o endereço da
página; o **nome** de um arquivo que ele baixa; e que tocou em um link de e-mail ou telefone,
nunca o endereço ou o número. Veja [os eventos de link](/pt/reference/web-sdk#link-events).

A partir do 0.7.0, um site também pode ativar os envios de formulário, desativados até que o
faça: um evento `form_submit` cada vez que um formulário é enviado, com `$form`, o `id` ou o
`name` do próprio formulário. Nunca um campo, o que foi digitado ou para onde o formulário é
enviado. Veja [os envios de formulário](/pt/reference/web-sdk#form-submissions).

Metas e funis contam o que já é coletado e não coletam nada a mais. Um funil mostra só totais
por etapa e oculta qualquer etapa que menos de 5 visitantes alcançaram.

Toda tabela de relatório é baixada como CSV. Um Admin também pode baixar os eventos brutos dos
últimos 90 dias, com o identificador de cada visitante trocado por um token que só vale dentro
daquele arquivo.

Um assistente de IA pode ler os relatórios por MCP, conectado ao entrar com a conta ou com um token
de acesso pessoal, ambos permitidos por um Admin e com expiração em até 6 meses: ele recebe os
totais que as telas mostram, nunca eventos brutos nem um identificador. Um valor de propriedade só
é citado para ele se pelo menos 5 visitantes o enviaram, e ele pode perguntar se chegaram eventos
nos últimos minutos, com uma resposta que traz apenas nomes de eventos e contagens. Para um
aplicativo conectado ao entrar, o AnalyticsTrend guarda o nome do aplicativo e o host para o qual
ele retorna, os hashes dos tokens de acesso e de renovação dele, o acesso escolhido, a expiração e quando foi usada pela última vez, até você ou um Admin revogar, o mesmo aplicativo se conectar de novo, os tokens de acesso serem desativados para você ou você sair da conta. Uma conexão expirada continua na lista como expirada até ser removida. Veja
[conectar um assistente de IA](/pt/guide/connect-ai).

Sem cookies. Sem impressão digital duradoura. Sem guardar endereços IP. Nada sobre quem as
pessoas são, a menos que você mesmo coloque em uma propriedade de evento, o que o [guia de
nomes](/pt/guide/naming) pede que você não faça.

## O que este site mede {#what-this-site-measures}

O analyticstrend.com conta as próprias visitas com o AnalyticsTrend, pelas mesmas regras do site
de qualquer cliente: sem cookies nos visitantes, nada que identifique alguém e caminhos de página
com cada identificador e token trocado pelo seu nome. Além das visualizações de página, ele envia
estes eventos, nenhum dos quais carrega uma conta, um projeto, um endereço de e-mail ou qualquer
coisa digitada:

- `signed_up`: uma conta foi criada.
- `signup_failed`: o formulário de cadastro foi recusado, só com um motivo geral: dados inválidos, um endereço já em uso, o limite diário ou um erro do nosso lado. Um formulário com o campo destinado a robôs preenchido não é contado.
- `signed_in`: alguém entrou.
- `sign_in_failed`: um login foi recusado, só com um motivo geral: endereço ou senha incorretos (nunca qual), tentativas demais ou o campo destinado a robôs. Ele nunca diz se o endereço tem uma conta.
- `password_reset_requested`: o formulário de senha esquecida foi enviado. Um formulário com o campo destinado a robôs preenchido não é contado.
- `password_reset_completed`: uma senha foi trocada por um link de redefinição.
- `email_confirmed`: o endereço de e-mail de um login foi confirmado.
- `project_created`: um projeto foi criado, com o seu tipo, site ou extensão.
- `install_code_copied`: o comando de instalação, o código ou a chave de escrita foi copiado, com o tipo do projeto.
- `first_event_received`: o primeiro evento de um projeto chegou enquanto a visão geral dele estava aberta.
- `cta_clicked`: um botão de cadastro ou de demonstração foi clicado, com onde ele estava.
- `disclosure_copied`: o manifesto, o rascunho ou o link do assistente de declaração para as lojas foi copiado.
- `outbound_link_clicked`: um link para outro site foi seguido, nomeando o site só se ele estiver em uma lista curta.
- `docs_code_copied`: um bloco de código desta documentação foi copiado.
- `article_finished`: o fim de um artigo foi alcançado.

Criar conta, entrar ou criar um projeto define um cookie, `at_just`, que diz qual dessas coisas
acabou de acontecer. Ele dura um minuto e é removido assim que a página seguinte o lê.

## Trabalhando em equipe {#working-as-a-team}

Uma conta reúne seus projetos e as pessoas que podem vê-los, cada uma com um papel de Leitura,
Escrita ou Admin, e um mesmo login pode pertencer a várias contas. Verifique o domínio de e-mail
da sua empresa e a conta vira uma organização, com qualquer pessoa de fora do domínio marcada
como Externa. Veja [sua conta](/pt/guide/accounts), [membros e papéis](/pt/guide/members-and-roles)
e [organizações](/pt/guide/organizations).

## Quanto custa {#what-it-costs}

Um teste grátis de três meses para cada conta nova, sem cartão. Os planos começam em US$ 9, CA$ 12
ou € 9 por mês; veja [Planos e uso](/pt/guide/plans-and-usage).

## Onde ficam os dados {#where-the-data-lives}

No Canadá, em uma infraestrutura que nós operamos.
