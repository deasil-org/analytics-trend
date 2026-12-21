---
description: "Os planos e preços do AnalyticsTrend em dólares e euros, o teste gratuito de três meses, o que conta como evento e o que acontece quando um projeto passa do limite."
source: 8615e3b5986f7060
---

# Planos e uso

O AnalyticsTrend cobra pelos eventos que seus projetos enviam a cada mês. Todo plano tem todos os
recursos e projetos ilimitados. Toda conta nova começa com um teste grátis de três meses.

| Plano | Eventos por mês | A coleta pausa em | Dólares americanos | Dólares canadenses | Euros |
| --- | --- | --- | --- | --- | --- |
| Starter | 100.000 | 120.000 | US$ 9 | CA$ 12 | € 9 |
| Growth | 500.000 | 600.000 | US$ 19 | CA$ 26 | € 19 |
| Pro | 2.000.000 | 2.400.000 | US$ 39 | CA$ 54 | € 39 |
| Scale | 5.000.000 | 6.000.000 | US$ 79 | CA$ 109 | € 79 |
| Starter anual | 100.000 | 120.000 | US$ 90 | CA$ 120 | € 90 |
| Growth anual | 500.000 | 600.000 | US$ 190 | CA$ 260 | € 190 |
| Pro anual | 2.000.000 | 2.400.000 | US$ 390 | CA$ 540 | € 390 |
| Scale anual | 5.000.000 | 6.000.000 | US$ 790 | CA$ 1.090 | € 790 |

Um ano custa dez meses. Em um plano anual, os eventos continuam sendo um limite mensal. Os preços
são em dólares canadenses (CA$) no Canadá, em euros (€) na União Europeia e em dólares americanos
(US$) nos outros lugares. Quem decide é o país de cobrança que você informa no pagamento. Os preços
em euros incluem o IVA; aos preços em dólares somam-se os impostos onde se aplicarem, no pagamento.

## O teste grátis {#the-free-trial}

Sem cartão. Cada conta nova ganha três meses. Um teste não tem limite de eventos; a coleta só pausa
depois de 6.000.000 de eventos em um mês, como no Scale. **Cobrança**, nas configurações da sua
conta, mostra o plano que cabe no seu uso, para você saber quanto vai pagar antes de o teste acabar.

## Quando um teste termina {#when-a-trial-ends}

Um teste dura três meses. Se ele terminar sem um plano, nada se perde de imediato:

| Dias depois do fim do teste | O que acontece |
| --- | --- |
| 14 e 3 antes | Os Admins da conta recebem um lembrete por e-mail |
| 0 a 30 | Tudo continua funcionando. Os Admins recebem um e-mail, e um aviso diz quando a coleta para |
| 30 | A coleta para: o coletor responde `402` e não armazena nada. Os relatórios mantêm tudo o que foi coletado até então |
| 53 | Os Admins recebem um último aviso: os dados são removidos em 7 dias |
| 60 | Os eventos e os relatórios são removidos |

Sua conta, os membros e os projetos continuam, chaves de escrita incluídas, então as instalações
que você tem continuam apontando para os mesmos projetos. Escolha um plano a qualquer momento e a
coleta recomeça em menos de um minuto. Se o seu aplicativo continuar enviando depois que a coleta
parou, os Admins recebem um e-mail, no máximo uma vez por mês, avisando.

Uma assinatura que termina, cancelada ou depois de pagamentos que não foram concluídos, segue os
mesmos dias a partir do fim do período pago.

## Pagar {#paying}

Os Admins de uma conta escolhem um plano em **Cobrança**, nas configurações da conta, mensal ou
anual, e gerenciam ali o cartão, as faturas e o cancelamento. Um plano se renova até ser cancelado.

Os planos são vendidos pelo Link, a página de pagamento da Stripe, que é o vendedor: o pagamento
acontece nas páginas do Link, os recibos vêm do Link e a fatura do cartão mostra `LINK.COM*`. Seu
e-mail, o nome da conta e o que o Link pedir no pagamento vão para a Stripe e o Link para configurar
a assinatura. Os dados do cartão nunca chegam até nós.

Cancelar em **Cobrança** encerra o plano na hora e reembolsa o tempo não usado no cartão que pagou,
menos as taxas desse pagamento. Excluir a conta faz o mesmo. A [política de
reembolso](https://analyticstrend.com/pt/refunds) tem os detalhes.

## O que conta {#what-counts}

Todo evento que seus projetos enviam em um mês do calendário, contado em UTC, como os dias dos
relatórios. O registro que o SDK web faz de quanto tempo uma página ficou visível não é um evento
e não conta, assim como nada que venha de um robô de busca ou de um navegador sem interface, que
é descartado antes de ser armazenado. As contagens são atualizadas a cada hora.

**Uso** mostra o mês até agora, a parte de cada projeto e os seis meses anteriores.
Só os Admins da conta podem ver.

## Avisos {#warnings}

Em um plano pago, os Admins da conta recebem um e-mail quando os eventos do mês chegam a 80% do
plano, e outro em 100%. Se a conta também passou do limite no mês anterior, o segundo e-mail
nomeia o plano que cabe. Os Admins também veem um aviso no painel enquanto a conta está
acima.

Esses e-mails são sobre a sua conta, então sempre vão para os Admins dela.

## Quando a coleta pausa {#when-collection-pauses}

Depois de 120% dos eventos de um plano, a coleta pausa até o dia primeiro do mês seguinte, ou até
a conta passar para um plano maior. O coletor responde aos SDKs `202` com
`"filtered": "paused"`, então eles não tentam de novo, e nada novo é armazenado. Tudo o que já foi
coletado continua.

O uso é contado a cada hora, então uma conta pode passar de 120% em até uma hora de eventos antes
de a pausa começar. Os Admins recebem um e-mail quando ela começa.

## O limite de taxa {#the-rate-limit}

Cada projeto pode enviar 50 eventos por segundo, com picos de até 500. Acima disso, o coletor
responde `429` com um cabeçalho `Retry-After`, e os SDKs enviam os eventos de novo um pouco depois
com os mesmos ids, então um pico curto não perde nada. Um projeto no Scale envia em média cerca de
2 eventos por segundo, então nenhum plano chega perto.

Dentro desse limite, um mesmo endereço pode enviar a um projeto 10 eventos por segundo, com picos
de até 200, para que um único remetente não esgote o que os outros visitantes do site precisam. O
endereço fica na memória só enquanto envia, nunca é armazenado.
