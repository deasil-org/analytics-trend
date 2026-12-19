---
description: "O que dizer à Chrome Web Store e ao Mozilla Add-ons sobre o AnalyticsTrend: sem código remoto, o que coleta, onde os dados ficam e o que nunca faz."
source: 2cca246c7cddb062
---

# Política das lojas e privacidade

A análise de uma extensão é uma questão de conformidade antes de ser uma questão de produto. Esta
página diz o que informar a cada loja, e por que uma integração do AnalyticsTrend é aprovada sem
complicação.

## Chrome Web Store {#chrome-web-store}

Duas políticas importam.

**Nada de código remoto.** O Manifest V3 exige que todo o código executável vá dentro do pacote da
extensão. Um snippet de análise convencional busca o próprio script em tempo de execução, o que é
código remoto e motivo de rejeição. Este SDK é uma dependência empacotada. Nada é baixado e
executado; o único tráfego de rede são dados, enviados para um endereço documentado.

**A User Data Policy** exige que você declare o que coleta, use apenas como declarado e se limite
ao que a função anunciada precisa. O que uma integração do AnalyticsTrend coleta:

| Coletado | Como declarar |
| --- | --- |
| Um identificador aleatório gerado na primeira execução, guardado no armazenamento da própria extensão | Não permite identificar uma pessoa, e não é derivado do dispositivo nem da pessoa |
| Os nomes de eventos e as propriedades que você escolhe enviar | O que você de fato enviar, que depende de você |
| Um país, e em 21 países uma região (um estado, uma província ou um território), deduzidos do endereço da requisição, que depois é descartado | Localização aproximada: nunca mais precisa que um estado ou uma província |
| A família do navegador, a família do sistema operacional e o tipo de dispositivo, lidos do User-Agent da requisição, que depois é descartado | Não permite identificar uma pessoa; nunca uma versão nem um modelo |
| O idioma principal do navegador, como pt, lido do cabeçalho Accept-Language da requisição, que depois é descartado | Não permite identificar uma pessoa; nunca uma região nem a lista completa de preferências |
| A versão da sua extensão, tirada do manifesto | Não diz respeito à pessoa: é o seu próprio número de versão |

Nada disso permite identificar uma pessoa **a menos que você torne isso possível** anexando os seus
próprios dados de usuário às propriedades dos eventos. O [guia de nomes](/pt/guide/naming) pede que
você não faça isso, e o motivo é este: a sua declaração descreve o que o SDK coleta, e deixa de
estar correta no momento em que você coloca um endereço de e-mail em uma propriedade.

Na seção de coleta de dados da página da loja, uma integração que segue estas orientações declara
**Location**, pelo país e pela região, e **User activity**, porque os eventos que você envia
registram o que as pessoas fazem na sua extensão e os exemplos do Chrome para essa caixa incluem
cliques. Nada mais da lista se aplica: nenhuma informação que identifique uma pessoa, nenhum dado de
saúde, nenhum dado financeiro, nenhuma informação de autenticação, nenhuma comunicação pessoal,
nenhum histórico da web e nenhum conteúdo de sites. O
[assistente de declaração para as lojas](https://analyticstrend.com/tools/store-disclosure) dá as
mesmas respostas, e o bloco do manifesto do Firefox, para o que mais a sua extensão coletar.

## Complementos da Mozilla {#mozilla-add-ons}

A Mozilla revisa à mão, e uma pessoa lê o seu código-fonte. Aqui isso joga a seu favor: uma
dependência empacotada que faz uma única requisição documentada é avaliada rápido, enquanto um
snippet ofuscado que busca script remoto é exatamente o que deixa um complemento parado por
semanas.

Três coisas para ter prontas.

**A URL de uma política de privacidade**, obrigatória para qualquer complemento que transmita
dados. Ela precisa dizer o que é coletado e para onde vai.

**O código-fonte para a revisão.** Se você publica um build empacotado ou minificado, a Mozilla
pode pedir o código-fonte original e as instruções de build. Nada neste SDK atrapalha isso. Não há
ofuscação nem carregamento de código em tempo de execução.

**Uma declaração de coleta de dados.** Obrigatória para complementos novos desde novembro de 2025,
e para todos os complementos ao longo de 2026. Análise é `technicalAndInteraction`, incluindo o
idioma do navegador, que a Mozilla aceita só como permissão opcional, mostrada como uma chave
quando alguém instala o seu complemento.

A Mozilla conta o país e a região como `locationInfo`, uma categoria própria, então declare isso
também como opcional. A partir do SDK 0.4.0 é uma chave separada que é respeitada: quem desliga a
localização e deixa a análise ligada continua sendo contado, sem país nem região.

Essa chave é uma escolha de verdade, e o Firefox não a impõe por você: ele registra a resposta e
deixa o resto para a sua extensão. O SDK a respeita: se a resposta for não, nada é guardado e nada
é enviado. Então, no Firefox, este produto funciona como opt-out para quem instala o seu
complemento, e os seus números ali contam só as pessoas que deixaram a chave ligada. O
[guia de instalação no Firefox](/pt/guide/install-firefox) tem o manifesto e o código para oferecer
de novo mais tarde.

## Residência dos dados {#data-residency}

Os dados são armazenados no Canadá.

## O que isto nunca faz {#what-this-never-does}

- Nenhum cookie.
- Nenhuma impressão digital, por canvas ou de outro jeito.
- Nenhuma identidade entre extensões ou entre sites. O identificador é restrito à única extensão ou
  ao único site que o gerou, então a mesma pessoa usando dois dos seus produtos são dois
  identificadores sem ligação. É uma propriedade da construção, não uma promessa de política.
- Nenhum armazenamento de endereços de rede. Um endereço é usado de passagem para deduzir um país e
  uma região, e depois descartado.
- Nenhuma contagem de um usuário do Firefox que desligou a análise nas configurações do
  complemento, nem, por padrão, de um navegador que envia Global Privacy Control quando o navegador
  deixa a extensão vê-lo. Firefox e Brave deixam; o Chrome não mostra o sinal ao segundo plano de
  uma extensão.
- Nenhuma venda nem compartilhamento de dados com ninguém.
