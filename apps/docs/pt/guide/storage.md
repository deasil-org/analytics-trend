---
description: "O que faz a configuração Armazenamento de um projeto de site: desativada por padrão, nada é guardado no dispositivo do visitante; quando ativá-la e o que ela pede de você."
source: 69afc10d0ad5b979
---

# Quando ativar o armazenamento

Cada projeto de site tem uma configuração chamada Armazenamento, nas configurações dele. Ela fica
desativada até você ativá-la. Esta página diz o que ela faz, quando ativá-la e o que ativá-la pede
de você.

## O que o armazenamento faz {#what-storage-does}

**Desativado, o padrão: nada fica guardado no dispositivo do visitante.**

- O script não guarda nada, não envia nenhum ID e não precisa de um banner de consentimento para
  a análise.
- O AnalyticsTrend reconhece um visitante durante um dia, por um hash do segredo do dia, do
  projeto, do endereço IP e do User-Agent. O segredo é apagado quando o dia termina.
- Visitantes, páginas, origens, campanhas, eventos, metas, e funis e jornadas dentro de um dia
  são contados como sempre.
- A retenção, os visitantes novos e recorrentes, e os funis e jornadas que passam da meia-noite
  deixam esses visitantes de fora, e dizem isso.

**Ativado: um ID aleatório no navegador do visitante.**

- O script guarda um ID aleatório, `analyticstrend.anonymousId`, no armazenamento local do
  navegador.
- O AnalyticsTrend reconhece o visitante de um dia para o outro, até ele apagar os dados do site.
- A retenção, os visitantes novos e recorrentes, e os funis e jornadas de vários dias o incluem.
- Guardar o ID pode exigir antes o consentimento do visitante (abaixo).

Ativá-lo leva dois passos: ative o armazenamento nas configurações do projeto e avise o script
do seu site. Na tag de script, é `data-storage="on"`; com `init`, é `storage: "on"`. Só o valor
exato `on` guarda um ID: qualquer outro valor, ou nenhum, não guarda nada. Os dois precisam de
`@analyticstrend/web` 0.10.0 ou posterior. A página de instalação no AnalyticsTrend dá a tag com
o atributo quando o armazenamento está ativado, e os
[guias de instalação](/pt/guide/install-web) a mostram completa.

## Deixe desativado quando {#leave-it-off-when}

- você não quer um banner de consentimento para a análise;
- visitantes, páginas, origens, campanhas, eventos, metas e funis dentro de um dia são o que você
  precisa.

Isso serve para a maioria dos sites de marketing, blogs, documentações e sites que você cria para
clientes.

## Ative quando {#turn-it-on-when}

você precisa da retenção, dos visitantes novos e recorrentes, ou de funis e jornadas de vários
dias, **e** o seu site já pede o consentimento dos visitantes, ou os seus visitantes estão onde
guardar um ID de análise não precisa dele. Aplicativos web em que as pessoas entram de novo e de
novo são o caso comum.

## O que ativá-lo pede de você {#what-turning-it-on-asks-of-you}

1. **Consentimento onde a lei pede.** Na UE, no EEE e no Reino Unido, guardar no dispositivo de um
   visitante qualquer coisa que não seja estritamente necessária para o que ele pediu exige antes
   o consentimento dele: o artigo 5(3) da Diretiva ePrivacy, e o artigo 6 das PECR do Reino
   Unido. A análise não costuma ser estritamente necessária; algumas autoridades isentam a medição
   de audiência sob condições estritas. Em outros lugares, verifique as regras de onde estão os
   seus visitantes.
2. **Pergunte antes de guardar.** Dê `on` ao script só quando o visitante aceitar; veja
   [pedir o consentimento](#asking-for-consent).
3. **Declare na sua ferramenta de consentimento e na declaração de armazenamento do seu site**, em
   estatísticas ou análise, mesmo não sendo um cookie: `analyticstrend.anonymousId`, um ID
   aleatório mantido no armazenamento local até o visitante apagar os dados do site. É a única
   coisa que o script guarda.
4. **Diga isso na sua política de privacidade:** o AnalyticsTrend como seu operador, o que ele
   coleta, o ID guardado e como apagá-lo, e que o
   [Global Privacy Control](/pt/reference/web-sdk#global-privacy-control) é respeitado. No
   analyticstrend.com, você pode indicar o
   [acordo de tratamento de dados](https://analyticstrend.com/pt/dpa).
5. **Respeite uma retirada.** Carregue o script sem `on`, e ele apaga o ID nesse carregamento.

Isto não é aconselhamento jurídico: pergunte a alguém que conheça a lei onde estão os seus visitantes.

## Pedir o consentimento {#asking-for-consent}

Ative o armazenamento no projeto e dê `on` só aos visitantes que aceitaram, quando a página
carrega. Todos os outros continuam sendo contados, sem nada guardado.

Com a tag de script, carregue-a quando a sua ferramenta de consentimento souber a escolha do
visitante. Pegue o `src`, o valor de `integrity` e a sua chave de escrita na página de instalação
do seu projeto:

```html
<script>
    function loadAnalyticsTrend(agreed) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
        script.integrity = "sha384-…";
        script.crossOrigin = "anonymous";
        script.dataset.writeKey = "wk_your_key_here";
        if (agreed) script.dataset.storage = "on";
        document.head.append(script);
    }
</script>
```

Com o pacote, passe a escolha para `init`:

```js
import { init } from "@analyticstrend/web";

init({ writeKey: "wk_your_key_here", storage: agreed ? "on" : "off" });
```

- **Um visitante que aceita no meio de uma página** é guardado a partir do próximo carregamento.
- **Um visitante que retira o consentimento** é carregado sem `on`, e o script apaga o ID nesse
  carregamento.
- **A retenção e os visitantes novos e recorrentes** cobrem os visitantes que aceitaram. Os
  relatórios dizem que parte dos visitantes eles deixam de fora.

Isto não é aconselhamento jurídico: pergunte a alguém que conheça a lei onde estão os seus visitantes.

## Com o armazenamento desativado {#with-storage-off}

Nada fica guardado, mas a sua política de privacidade continua dizendo que o AnalyticsTrend conta
as visitas para você, e que o endereço IP e o User-Agent de cada visitante são usados para o hash
do dia e para saber a região dele, e depois descartados.
[O que ele coleta](/pt/guide/what-is-analyticstrend) lista o resto.

Isto não é aconselhamento jurídico: pergunte a alguém que conheça a lei onde estão os seus visitantes.

## Trocar de modo {#switching}

- **O histórico fica como estava.** Nada do que já foi contado muda.
- **De ativado para desativado:** os visitantes de antes não podem ser ligados a ninguém depois,
  então a retenção para de crescer a partir desse dia. O script apaga o ID antigo do navegador de
  cada visitante na próxima visita.
- **De desativado para ativado:** cada visitante começa como novo, porque nada estava guardado
  para reconhecê-lo.

A configuração pede que você confirme antes de mudar, e diz qual desses casos se aplica.

Isto não é aconselhamento jurídico: pergunte a alguém que conheça a lei onde estão os seus visitantes.
