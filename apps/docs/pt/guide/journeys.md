---
description: Como ler o que os visitantes fazem em sequência, do início de uma visita, depois de uma etapa ou antes dela, desenhado como um fluxo, com um exemplo de cada.
source: 092b72f79235b7e1
---

# Jornadas

Uma jornada é o que as pessoas fazem em ordem: a página em que chegam, a página depois dela, o
evento depois disso. Enquanto um [funil](/pt/guide/funnels) pergunta quantos alcançaram etapas que
você nomeia de antemão, a página **Jornadas** mostra as etapas que as pessoas realmente seguiram,
para você encontrar os caminhos que nem pensaria em perguntar.

As jornadas são desenhadas como um fluxo. Cada coluna é uma etapa, cada bloco uma página ou um
evento, tão alto quanto as visitas que o alcançaram, e as faixas entre as colunas mostram quantas
passaram de um para o seguinte. Apontar para um bloco ou uma faixa mostra os números dele; uma
tabela com os mesmos números fica a um clique, em **Tabela**, e no celular as etapas são listadas
uma embaixo da outra.

## Visitas e etapas {#visits-and-steps}

- **Uma visita** é a atividade de um visitante até passarem 30 minutos sem nada. A próxima etapa
  depois disso começa uma visita nova. Uma visita é contada no período pela primeira etapa.
- **Uma etapa** é uma visualização de página, nomeada pelo caminho, como `/pricing`, uma
  visualização de tela de um aplicativo, nomeada pela tela, como `Note editor`, ou qualquer outro
  evento, nomeado pelo nome do evento, como `signup`. Em uma extensão, toda etapa é um evento.
- **Repetições se juntam.** Recarregar uma página, ou enviar o mesmo evento duas vezes seguidas, é
  uma etapa só.
- **Só páginas**, em um site, deixa os eventos de fora e mostra só as páginas. Em um aplicativo é
  **Só telas**, que mostra só as telas.

Cada coluna mostra as seis etapas mais comuns e **Outros** para o resto, e diz quantas visitas
terminaram ali.

## Desde a entrada {#from-entry}

A primeira etapa de cada visita e depois as quatro seguintes. Responde a como as pessoas chegam e
para onde vão em seguida.

Um site de receitas vê a maioria das visitas começar em `/` e um terço delas seguir para
`/recipes/lemon-pasta`, enquanto as visitas que começam em `/blog/knife-skills` terminam quase
sempre ali. O post do blog traz gente, e manda poucas pessoas para outro lugar.

## Depois de uma etapa {#after-a-step}

Escolha uma etapa, ou uma [meta](/pt/guide/goals), e veja o que as visitas fizeram depois da
primeira vez que a alcançaram. Responde ao que as pessoas fazem em seguida.

Um site escolhe `/pricing`. A coluna seguinte mostra `/signup` para alguns,
`/docs/guide/install-web` para outros, e muitos terminando nos preços. Se a coluna da documentação
for grande, as pessoas querem saber como funciona antes de se cadastrar.

Uma extensão escolhe `popup_opened`. A coluna seguinte mostra `settings_opened` e
`export_started`, e quantos fecharam o popup sem fazer nada, etapa por etapa.

## Antes de uma etapa {#before-a-step}

Escolha uma etapa ou uma meta, e veja as etapas que levaram à primeira vez que uma visita a
alcançou, lendo de trás para a frente: a última coluna é a sua etapa, a anterior o que veio logo
antes, e assim por diante. Responde ao que leva até ela.

Um site escolhe a meta **Cadastrado**. As colunas antes dela mostram quais páginas as pessoas leram
pelo caminho, como `/pricing` e depois `/signup`, ou um artigo, depois a página inicial, depois o
cadastro.

## Lendo o fluxo {#reading-the-flow}

Cada coluna é uma etapa. Uma etapa mostra a parte que tem do início: das visitas da primeira coluna
(a última, lendo de trás para a frente). **Abandono** em uma coluna são as visitas que não foram
além da etapa anterior; lendo de trás para a frente, **Nenhuma etapa anterior** são as visitas que
começaram ali. **Outros** é toda etapa além das linhas mostradas.

- **Barras ou Cartões:** dois jeitos de desenhar a mesma jornada. As barras mostram o fluxo com mais
  clareza; os cartões dão mais espaço ao nome de cada etapa. A escolha fica guardada no link, então
  um link compartilhado abre a mesma visualização.
- **Selecione uma etapa** para seguir o caminho dela: o caminho fica sólido, todo o resto
  esmaece, e as colunas depois dela (antes dela, lendo de trás para a frente) contam só as visitas
  que passaram por ela. Selecione uma etapa na coluna seguinte para ir mais longe; **Limpar
  seleção** recomeça. Apontar para uma etapa mostra o caminho dela sem selecioná-la.
- **+** adiciona uma etapa na ponta, até 8; **−** remove a etapa da ponta, até 3.
- **Linhas por etapa** mostra de 3 a 10 etapas em cada coluna antes de Outros.
- **Ocultar eventos** tira uma etapa de toda visita, então a etapa seguinte sobe. Útil para um
  evento que dispara entre toda página, como uma rolagem ou um sinal periódico. A etapa em que uma
  jornada começa ou termina não pode ser ocultada.

## O que não é mostrado {#what-is-not-shown}

Uma etapa, uma faixa, Outros ou um Abandono alcançado por menos de 5 visitas não é mostrado, em
nenhuma profundidade nem com nenhuma etapa ocultada, para que ninguém possa ser destacado em um
site pequeno. Uma etapa abaixo de 5 é contada em Outros; uma faixa abaixo de 5 é contada na faixa
para Outros. As jornadas são contadas a partir dos eventos brutos, guardados por 90 dias, então um
período mais longo conta os últimos 90 dias dele e avisa.

As jornadas também podem ser pedidas por um assistente de IA, como `get_journeys`: veja as
[ferramentas MCP](/pt/reference/mcp-tools).
