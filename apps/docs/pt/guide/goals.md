---
description: Como definir uma meta a partir de um evento, de uma propriedade de evento ou de uma página, com exemplos resolvidos, e como ler conversões, realizações e taxas de conversão.
source: 8c1aef06b3c82eeb
---

# Metas

Uma meta é uma ação que importa para você: um cadastro, um link de compra seguido, uma página de
agradecimento alcançada. Depois que vira uma meta, o AnalyticsTrend conta quantas vezes ela
acontece e quantos visitantes a realizam, e mostra quais origens, páginas, países e dispositivos
convertem melhor.

Um projeto pode ter até 20 metas. Membros com Escrita ou Admin adicionam uma com **Nova meta**, na
página **Metas** do projeto, e alteram ou excluem uma pelo menu no fim da linha dela; qualquer
pessoa que possa ler o projeto as vê.

## Os tipos {#the-kinds}

Uma meta conta um destes:

| Tipo | Conta | Exemplo |
| --- | --- | --- |
| **Um evento** | todo evento com esse nome | `newsletter_signup` |
| **Um evento com uma propriedade** | esse evento, só quando uma propriedade tem um valor | `affiliate_click` em que `store` é `amazon` |
| **Uma página**, para um site | as visualizações dessa página, ou de todas as páginas sob ela | `/thank-you`, ou `/recipes/*` |
| **Uma tela**, para um aplicativo | as visualizações dessa tela, ou de toda tela cujo nome começa por ela | `Settings`, ou `Settings*` |

## Exemplos {#examples}

### Um cadastro {#a-signup}

Seu site envia `newsletter_signup` quando o formulário é enviado (veja
[registrando eventos](/pt/guide/events)):

```js
analytics.track("newsletter_signup", { placement: "footer" });
```

Em **Metas**, pressione **Nova meta** e preencha o formulário:

- **Nome**: Cadastro na newsletter
- **Conta**: Um evento
- **Nome do evento**: `newsletter_signup`

Deixe **Propriedade** e **Valor** vazios, para que todo cadastro conte, onde quer que o formulário
esteja.

### Um link de compra para uma única loja {#a-purchase-link-to-one-store}

Um site de receitas tem links para várias lojas e quer só a Amazon. Ele envia:

```js
analytics.track("affiliate_click", { store: "amazon" });
```

A meta é o evento com uma propriedade:

- **Nome**: Clique na Amazon
- **Conta**: Um evento
- **Nome do evento**: `affiliate_click`
- **Propriedade**: `store`, **Valor**: `amazon`

O valor é comparado exatamente, como texto, então `amazon` não corresponde a `Amazon`, e um número
enviado como `7` corresponde ao valor `7`.

### Um link para outro site, sem escrever código {#a-link-to-another-site-without-writing-code}

Com [os eventos de link](/pt/reference/web-sdk#link-events) ativados, todo link seguido para outro
site envia `outbound_click` com o nome do host do site em `$host`. Uma meta pode corresponder a ele:

- **Nome do evento**: `outbound_click`
- **Propriedade**: `$host`, **Valor**: `www.amazon.ca`

`$host`, `$file`, de `file_download`, e `$form`, de `form_submit`, são as únicas propriedades do
próprio AnalyticsTrend a que uma meta pode corresponder. Então o download de um arquivo específico
é o evento `file_download` com `$file` igual ao nome dele, como `price-list.pdf`.

### Um formulário enviado, sem escrever código {#a-form-sent-without-writing-code}

Com [os envios de formulário](/pt/reference/web-sdk#form-submissions) ativados, todo formulário
enviado manda `form_submit` com o `id` do formulário, ou o `name`, em `$form`. Uma meta para um
formulário:

- **Nome do evento**: `form_submit`
- **Propriedade**: `$form`, **Valor**: `newsletter`

Ela conta que o formulário foi enviado, não que o seu servidor aceitou o que havia nele. Quando essa
diferença importa, como em um cadastro, envie um evento próprio depois que ele der certo.

### Uma página alcançada {#a-page-reached}

A meta de um site pode ser uma página, contada pelas visualizações dela:

- **Nome**: Formulário de contato enviado
- **Conta**: Uma página
- **Página**: `/thank-you`

Termine a página com `*` para contar todas as páginas sob ela: `/recipes/*` conta `/recipes/lasagna`
e `/recipes/soup/winter`, mas não o próprio `/recipes`. Um `*` só pode vir no fim.

Uma meta de página precisa de visualizações de página. A tag script as envia, e o pacote também, com
`pageViews: "history"`; veja [instalar em um site](/pt/guide/install-web#_2-initialise-once).

### Uma tela alcançada {#a-screen-reached}

A meta de um aplicativo pode ser uma tela, contada pelos eventos `screen_view` que ele envia. Uma
meta de tela:

- **Nome**: Configurações abertas
- **Conta**: Uma tela
- **Tela**: `Settings`

Termine a tela com `*` para contar toda tela cujo nome começa por ela: `Settings*` conta `Settings`
e `Settings › Account`. Um `*` só pode vir no fim. Veja [Telas](/pt/guide/install-app#screens) para
enviá-las.

## Receita {#revenue}

Uma meta de evento também pode somar uma propriedade do evento como receita: o valor de uma compra,
por exemplo. Em **Propriedade de receita**, informe a propriedade, como `amount`, e escolha a
**Moeda** em que ela está. Envie o valor na unidade principal da moeda, como número ou como texto
que se leia como número:

```js
analytics.track("checkout_completed", { amount: 19.99 });
```

A meta passa a mostrar a receita ao lado das conversões, e todo detalhamento com a meta escolhida
mostra a de cada linha: qual campanha, origem ou página de entrada trouxe o dinheiro, não só as
pessoas. Uma meta tem uma única moeda, e os valores são somados como enviados, nunca convertidos;
uma loja que vende em duas moedas cria uma meta para cada uma. Um evento sem um valor utilizável
ainda conta como conversão e não acrescenta nada à receita.

Um número de receita vindo de menos de 5 conversões aparece como um traço, no painel, no CSV e por
MCP: com um único comprador, a receita de uma linha seria o que essa pessoa pagou. Envie só o
valor, nunca um número de pedido ou qualquer coisa sobre o comprador. Adicionar, mudar ou remover a
receita muda o que a meta conta, então o histórico dela recomeça a partir dos últimos 90 dias.

## Lendo uma meta {#reading-a-goal}

Cada meta mostra:

- **Conversões**: os dias de visitante em que ela aconteceu. Alguém que se cadastra duas vezes no
  mesmo dia é uma conversão; em dois dias diferentes, duas.
- **Realizações**: cada vez que ela aconteceu.
- **Taxa de conversão**: as conversões sobre todos os dias de visitante do período.
- **Variação** em relação ao período anterior de mesma duração.

Clique em uma meta para ver as conversões por origem ou, para uma extensão, por lugar.

## Uma meta em todo detalhamento {#a-goal-on-every-breakdown}

Origens, Referências, Páginas de entrada, Locais, Dispositivos e [Versões](/pt/guide/versions) têm
cada um uma opção **Meta** acima da tabela. Escolha uma, e duas colunas entram na tabela: as
conversões e a taxa de conversão de cada linha. O gráfico acima acompanha: ele desenha a taxa de
conversão de cada linha ao longo do tempo, ou as conversões, escolhidas com **Taxa de conversão** e
**Conversões** acima dele. É assim que se responde "qual campanha trouxe pessoas que se cadastraram",
e não só "qual trouxe mais gente", e que se vê uma versão que converte pior que a anterior.

## Quando uma meta muda {#when-a-goal-changes}

Uma meta nova é contada a partir dos últimos 90 dias de eventos, os únicos ainda guardados, e a
página diz "Contando os últimos 90 dias…" até terminar. Daí em diante, ela é contada a cada hora,
enquanto existir.

Mudar o que uma meta conta recomeça o histórico dela a partir dos últimos 90 dias. Renomeá-la, não.
Excluí-la exclui também o histórico. Uma meta que é uma etapa de um funil não pode ser excluída
enquanto o funil a usar.

## Depois, coloque as metas em ordem {#then-put-goals-in-order}

De duas a oito metas na ordem em que as pessoas as alcançam formam um [funil](/pt/guide/funnels):
quantos visitantes passaram de uma para a seguinte.
