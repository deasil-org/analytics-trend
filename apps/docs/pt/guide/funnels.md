---
description: Como montar um funil a partir de metas, escolher a janela e ler quantos visitantes continuaram em cada etapa, com um exemplo resolvido.
source: f58203c3f6f449f7
---

# Funis

Um funil são de duas a oito [metas](/pt/guide/goals) na ordem em que as pessoas as alcançam, como
ver a página de preços, começar um cadastro e terminá-lo. Ele mostra quantos visitantes
alcançaram cada etapa depois da anterior, e que parte deles seguiu em frente, para você ver onde
as pessoas param.

Um projeto pode ter até 10 funis. Membros com Escrita ou Admin os montam na página **Funis** do
projeto; qualquer pessoa que possa ler o projeto os vê.

## Um exemplo resolvido {#a-worked-example}

Um site quer saber quantos visitantes que olham os preços acabam se cadastrando.

**1. Transforme cada etapa em uma meta.** Em **Metas**, adicione três:

| Meta | Conta |
| --- | --- |
| Preços vistos | Uma página: `/pricing` |
| Cadastro iniciado | Um evento: `signup_started` |
| Cadastro concluído | Um evento: `signup_completed` |

Os dois eventos vêm do próprio código do site, como em [registrando eventos](/pt/guide/events):

```js
analytics.track("signup_started");
// …and once the account exists:
analytics.track("signup_completed", { plan: "starter" });
```

**2. Monte o funil.** Em **Funis**, pressione **Novo funil**, dê o nome "De preços a cadastro"
e escolha as etapas em ordem: **Etapa 1** Preços vistos, **Etapa 2** Cadastro iniciado, **Etapa 3**
Cadastro concluído. Deixe as outras etapas como **Nenhum**. Em **Em até**, escolha **1 dia**.

**3. Leia.** Com números inventados:

| Etapa | Visitantes | Da primeira etapa | Desde a etapa anterior |
| --- | ---: | ---: | ---: |
| 1. Preços vistos | 1.200 | — | — |
| 2. Cadastro iniciado | 300 | 25,0% | 25,0% |
| 3. Cadastro concluído | 240 | 20,0% | 80,0% |

- **Visitantes**: quantos alcançaram aquela etapa depois da anterior, dentro da janela.
- **Da primeira etapa**: esse número como parte dos visitantes da etapa 1.
- **Desde a etapa anterior**: como parte da etapa logo acima. A maior queda aqui, dos preços para o
  início do cadastro, é onde olhar primeiro.

## A janela {#the-window}

**Em até** define quanto tempo depois da primeira etapa as outras ainda contam: **1 hora**,
**1 dia** ou **7 dias**. Um visitante que viu a página de preços na segunda-feira e se cadastrou na
sexta está na última etapa de um funil de 7 dias, e não na de um de 1 dia.

Escolha a janela mais curta que combine com o jeito como as pessoas realmente decidem. Uma compra
pensada por uma semana precisa de 7 dias; um formulário preenchido de uma vez precisa de 1 hora, e
uma janela mais longa contaria alguém que voltou dias depois por outro motivo.

## Como ele conta {#how-it-counts}

- **A etapa 1** é a primeira vez que cada visitante a alcança no período.
- **Cada etapa seguinte** é a primeira vez que aquele visitante a alcança depois da etapa anterior,
  e não depois da janela contada a partir da etapa 1. Uma etapa feita fora de ordem não conta.
- **Os filtros valem.** Filtre pelo Canadá, ou pelos visitantes de uma campanha, e o funil conta só
  os deles.
- **No máximo os últimos 90 dias.** Os funis contam a partir dos eventos brutos, guardados por 90
  dias, então um período mais longo diz a partir de que dia conta.

## Etapas alcançadas por menos de 5 {#steps-reached-by-fewer-than-5}

Uma etapa alcançada por menos de 5 visitantes mostra "menos de 5" no lugar do número, e as
porcentagens dela mostram um traço. Senão, o funil de um site pequeno poderia destacar alguém:
dois visitantes que alcançaram uma etapa no mesmo dia vindos do mesmo país poderiam ser duas
pessoas que você conhece. O funil só mostra totais, nunca quem.

A [exportação em CSV](/pt/guide/reports#exporting) segue a mesma regra: uma etapa ocultada é
escrita "fewer than 5", com as porcentagens vazias.

## Mudar um funil {#changing-a-funnel}

Mude as etapas, a ordem ou a janela a qualquer momento: um funil é contado quando você o abre, a
partir dos eventos já guardados, então a mudança aparece na hora. Cada etapa precisa ser uma meta
diferente.
