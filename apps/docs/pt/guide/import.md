---
description: "Como importar o histórico de um site do Google Analytics, do Plausible ou do Fathom, o que é importado e o que não pode ser, e como ler os números importados ao lado dos seus."
source: d1fb01b6eb9a0579
---

# Importar histórico

Mudar para o AnalyticsTrend vindo de outra ferramenta não significa começar com um gráfico
vazio. Você pode trazer o histórico de um site do **Google Analytics 4**, do **Plausible** ou do
**Fathom**, e seus gráficos continuam de onde ele parou.

Só os admins importam, em **Configurações → Importar histórico** do projeto. As importações são
grátis em todos os planos e durante o teste, e nunca contam para os seus eventos do mês.

## O que é importado {#what-comes-in}

Para cada dia importado:

- visitantes, novos visitantes, visualizações de página, visitas, taxa de rejeição e duração das
  visitas;
- principais páginas e páginas de entrada;
- canais, fontes, mídias, campanhas e sites de referência;
- países, regiões (quando o AnalyticsTrend conhece o nome), dispositivos, navegadores, sistemas
  operacionais e idiomas;
- o total diário de cada evento, então uma [meta](/pt/guide/goals) sobre um evento ou uma página
  importados mostra o histórico.

Cada dia guarda suas 1.000 páginas, fontes etc. mais acessadas; o resto é contado junto em
**(other)**, como nos totais diários do próprio AnalyticsTrend.

## O que não pode ser importado {#what-cannot-come-in}

Funis, jornadas, retenção, versões e receita não podem ser importados, e nada sobre uma pessoa é
importado nunca: os totais diários das outras ferramentas não os trazem. Esses relatórios
começam com os seus próprios dados.

## Como ler os dias importados {#how-imported-days-read}

- **Sombreados e marcados.** Em cada gráfico, os dias importados aparecem sombreados e marcados
  com a origem, por exemplo *Importado do Google Analytics*.
- **Totais diários somados.** O AnalyticsTrend conta um visitante uma só vez em qualquer
  período dos seus próprios dias. Os dias importados trazem apenas o total de cada dia, então um
  visitante que veio em três dias importados conta três vezes. Por isso, um período de dias
  importados mostra mais visitantes do que a outra ferramenta para o mesmo período. O Google
  Analytics também conta *usuários* em parte por cookies, enquanto o AnalyticsTrend conta
  navegadores.
- **Sem filtros.** Os totais importados chegam um detalhamento por vez, então não podem ser
  divididos por outro. Com um filtro, um relatório deixa os dias importados de fora e avisa.
- **Os dias da outra ferramenta.** Os dias são os do fuso horário em que a outra ferramenta os
  contou.
- **Nenhum dia duas vezes.** O histórico termina na véspera do primeiro evento do seu projeto. Se
  um evento chegar atrasado para um dia importado, esse dia passa a ser seu.

As comparações com o período anterior, e o dia habitual do
[alerta de pico de tráfego](/pt/guide/accounts#email-notifications), também usam os dias
importados.

## Do Google Analytics {#from-google-analytics}

1. Escolha **Entrar com o Google** e permita que o AnalyticsTrend leia seus dados do Analytics.
2. Escolha a propriedade do GA4. Se ela viu mais de um site, escolha o que este projeto mede.
3. Escolha o primeiro dia a importar, ou deixe vazio para importar tudo, e comece.

O AnalyticsTrend lê a propriedade uma vez, em segundo plano, e depois exclui o acesso que o
Google deu. Cada admin recebe um e-mail quando a importação termina.

::: info A verificação do Google
Para ler dados do Google Analytics, o Google precisa verificar o aplicativo do AnalyticsTrend.
Até lá, no máximo 100 pessoas podem se conectar, e o Google mostra uma tela de "app não
verificado" antes do login.
:::

## Do Plausible {#from-plausible}

1. No Plausible, abra as configurações do seu site, depois **Imports & Exports**, e escolha a
   exportação em CSV. O Plausible envia um arquivo zip por e-mail.
2. Envie esse arquivo zip, de até 50 MB, e comece.

O Plausible dá as regiões como códigos, não como nomes, então elas não são importadas do
Plausible.

## Do Fathom {#from-fathom}

1. No Fathom, crie um token de API com acesso de leitura (**Settings → API**).
2. Cole-o, escolha o site e o primeiro dia a importar, e comece.

O token só fica guardado, criptografado, enquanto a importação roda. Cada solicitação que a
importação faz conta para as suas visualizações de página no Fathom, como toda solicitação à API
do Fathom.

## Duas importações, e excluir uma {#two-imports-and-deleting-one}

Um projeto comporta até 5 importações, e só uma roda por vez. Duas importações podem ficar lado
a lado quando os dias não se sobrepõem, por exemplo Google Analytics até 2024 e Plausible depois.
Uma importação que se sobreporia a outra oferece substituí-la.

Excluir uma importação, na mesma página, tira os dias dela de todos os relatórios de uma vez.
