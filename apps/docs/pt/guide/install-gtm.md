---
description: "Adicione o AnalyticsTrend com o Google Tag Manager: adicione o modelo de tag pela galeria, conte visualizações de página e envie eventos como cadastros."
source: e4dc1f266b0f907b
---

# Instalar com o Google Tag Manager

O modelo de tag do AnalyticsTrend adiciona o AnalyticsTrend a todas as páginas em que está o seu
contêiner do Tag Manager. Uma tag conta as visualizações de página, navegação de página única
incluída; outra envia um evento, como um cadastro. Você precisa da chave de escrita do seu
projeto, na página de instalação dele no AnalyticsTrend.

## Instalar {#install}

**Pela galeria.** No Tag Manager, vá em **Modelos → Modelos de tag → Pesquisar na galeria**,
procure AnalyticsTrend na Community Template Gallery e escolha **Adicionar ao espaço de
trabalho**.

**À mão.** Se a galeria não o encontrar, baixe
[template.tpl](https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl) do
[repositório](https://github.com/deasil-org/analytics-trend-gtm) dele. No Tag Manager, vá em
**Modelos → Modelos de tag → Novo**, abra o menu **⋮**, escolha **Importar**, selecione o arquivo
e salve.

Depois adicione a tag que conta as visualizações de página:

1. Vá em **Tags → Nova**, escolha **Configuração da tag** e selecione **AnalyticsTrend**.
2. Deixe **What this tag does** em **Count page views** e cole sua chave de escrita.
3. Defina o acionador como **Inicialização - Todas as páginas**. Dispare-a uma vez por página: o
   script conta sozinho cada página para onde o visitante vai, então não precisa de nenhum
   acionador de alteração de histórico.
4. Salve e **Envie** o contêiner para publicá-lo.

**Count clicks on links to other sites** e **Count file downloads** ficam desligadas até você
ligá-las. Elas enviam `outbound_click` com o nome do outro site e `file_download` com o nome do
arquivo; veja [os eventos de links](/pt/reference/web-sdk#link-events), e diga isso onde o seu
site descreve o que mede. O modelo é em inglês, como todos os modelos do Tag Manager.

O modelo carrega o script do jsDelivr, numa versão fixa, e o Tag Manager não lhe permite nenhum
outro endereço. O Tag Manager não consegue pôr atributos num script que carrega, então o modelo
passa as opções ao script por uma variável global da página; veja
[as opções a partir de uma variável global](/pt/reference/web-sdk#options-from-a-page-global).

### Consentimento {#consent}

O AnalyticsTrend não grava cookies e ignora os navegadores que enviam Global Privacy Control,
então o modelo não pede nenhum consentimento próprio. Se o seu site espera um consentimento antes
de qualquer medição, abra **Configurações avançadas → Configurações de consentimento** (Consent
Settings) da tag, escolha **Exigir consentimento adicional para a tag ser disparada** e adicione
`analytics_storage`. As duas tags passam a esperar por ele.

## Deixar você de fora {#leave-yourself-out}

Um navegador que envia Global Privacy Control nunca é contado; veja
[a opção](/pt/reference/web-sdk#global-privacy-control). Para deixar de fora também um site de
teste ou de staging, adicione uma exceção à tag: um acionador com **Page Hostname** que
corresponda a ele. Ou indique só o seu domínio de verdade no projeto; veja
[Limitar quais sites podem enviar eventos](/pt/guide/projects#limit-which-sites-can-send-events).

## Enviar um evento {#send-an-event}

Adicione uma segunda tag do AnalyticsTrend e defina **What this tag does** como **Send an event**:

1. Dê a ela um **Event name**, como `signup`: palavras em minúsculas unidas por sublinhados; veja
   [como nomear](/pt/guide/naming).
2. Adicione **Event properties** se precisar, como `plan` com `free`. Nunca ponha ali o nome de
   uma pessoa, o e-mail dela nem nada mais que a identifique.
3. Defina o acionador como o que você quer contar, como um acionador **Envio de formulário** ou um
   **Evento personalizado** que o seu site envia para a camada de dados.

Um evento disparado antes de a tag de visualizações de página ter carregado o script espera por
ele, então a ordem das tags não importa. Depois crie uma [meta](/pt/guide/goals) com o evento.

## Conferir se funciona {#check-it-works}

Escolha **Visualizar** no Tag Manager e abra o seu site: a tag do AnalyticsTrend aparece em
**Tags disparadas**. Depois abra a página de instalação do seu projeto no AnalyticsTrend: assim
que a visualização de página chega, a etapa de instalação mostra que está recebendo eventos. As
visitas na visualização são contadas como as outras.

## Atualizar {#update}

Quando a galeria tem uma versão mais nova, **Modelos** marca o AnalyticsTrend com uma
atualização. Abra-o, revise a mudança e aceite, depois **Envie** o contêiner. Um modelo importado
à mão se atualiza importando por cima o `template.tpl` mais novo.

## Remover {#remove}

Exclua as tags do AnalyticsTrend em **Tags**, depois o modelo em **Modelos**, e **Envie** o
contêiner. Nada fica nas suas páginas.
