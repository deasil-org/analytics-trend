---
description: "Adicione o AnalyticsTrend a uma extensão WXT, pelo módulo de análise do WXT ou diretamente pelo SDK de extensão, para Chrome e Firefox a partir de um só projeto."
source: e7ea2598cb041a81
---

# Instalar com WXT

O [WXT](https://wxt.dev) monta para você o manifesto, o segundo plano e cada página da extensão,
para Chrome e Firefox a partir de um único projeto. O AnalyticsTrend se encaixa de duas formas:

- **Com o módulo de análise do WXT.** `@analyticstrend/wxt-analytics` é um provedor para ele.
  Chame `analytics.track` de qualquer página, popup ou content script, e ligue ou desligue a
  análise com a própria chave do WXT.
- **Diretamente.** Chame você mesmo o SDK de extensões, dentro de `defineBackground`.

As duas mantêm o que o SDK garante: os eventos sobrevivem a um segundo plano suspenso, a escolha
de coleta de dados do Firefox é respeitada e as desinstalações podem ser registradas.

## Comece pelo template {#start-from-the-template}

```bash
npx giget@latest gh:deasil-org/analytics-trend-integrations/templates/wxt my-extension
cd my-extension
cp .env.example .env
npm install
```

Coloque a sua chave de escrita em `.env` e rode `npm run dev`. O
[template](https://github.com/deasil-org/analytics-trend-integrations/tree/main/templates/wxt)
usa o módulo de análise, e o popup dele tem uma chave "Share anonymous usage".

## Com o módulo de análise do WXT {#with-wxt-s-analytics-module}

```bash
npm install @analyticstrend/wxt-analytics @analyticstrend/extension @wxt-dev/analytics@0.5.4
```

::: warning Use @wxt-dev/analytics 0.5.4 com npm
As versões 0.5.5 e 0.5.6 publicam um script `postinstall` de desenvolvimento que falha no npm, e
a instalação para. O pnpm pula os scripts de instalação das dependências e funciona com qualquer
uma delas.
:::

Adicione o módulo, e o bloco do Firefox, em `wxt.config.ts`:

```ts
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/analytics/module"],
  manifest: ({ browser }) => ({
    permissions: ["storage"],
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "your-extension@example.com",
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
            optional: ["technicalAndInteraction", "locationInfo"],
          },
        },
      },
    }),
  }),
});
```

Depois o provedor, em `app.config.ts`:

```ts
import { analyticsTrend } from "@analyticstrend/wxt-analytics";

export default defineAppConfig({
  analytics: {
    enabled: storage.defineItem<boolean>("local:analytics-enabled", { fallback: true }),
    providers: [
      analyticsTrend({ writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY, uninstallTracking: true }),
    ],
  },
});
```

A chave do WXT vem desligada por padrão, então nomeie um item `enabled` como acima, ou chame
`analytics.setEnabled(true)` quando a pessoa concordar. De qualquer forma o provedor a segue:
enquanto estiver desligada, nada é enviado nem guardado, e o link de desinstalação é apagado.

Envie eventos de qualquer lugar:

```ts
import { analytics } from "#analytics";

analytics.track("popup_opened");
```

### O que chega ao AnalyticsTrend {#what-reaches-analyticstrend}

O módulo do WXT anexa a cada evento mais do que o AnalyticsTrend coleta. O provedor descarta o
excesso.

| O WXT entrega ao provedor | O que acontece |
| --- | --- |
| `track`: o nome do evento e as propriedades | Enviados como o evento e as propriedades dele |
| Um clique rastreado automaticamente: tag, id, classe | Enviados |
| Um clique rastreado automaticamente: texto e link | Descartados. Em um site, são o conteúdo daquele site e um endereço completo |
| `page(url)` | `page_viewed`, com `path` só para as páginas da própria extensão; uma página de site não recebe caminho |
| `identify`: um id de usuário e propriedades | Ignorados. O SDK mantém o próprio identificador aleatório |
| Idioma, tela, referenciador, endereço, título, sessão, versão do navegador | Nunca enviados |

Os nomes de eventos seguem as [regras de nomes](/pt/guide/naming): letras minúsculas, dígitos e
sublinhados. Um nome que as viole é descartado.

A `version` do manifesto vai com todo lote, para [Versões](/pt/guide/versions).

## Diretamente, sem o módulo {#directly-without-the-module}

```ts
// entrypoints/background.ts
import { initBackground } from "@analyticstrend/extension";

export default defineBackground(() => {
  const analytics = initBackground({
    writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY,
    uninstallTracking: true,
  });
  analytics.track("background_started");
});
```

::: danger Dentro de main(), nunca no nível superior
O WXT importa o arquivo de segundo plano no Node durante o build, para ler as opções dele. O código
do nível superior roda nesse momento, no Node, não no navegador. `main()` roda a cada início do
segundo plano e não pode ser `async`, o que combina com `initBackground`: ele não deve ser aguardado
de qualquer forma.
:::

De um popup ou content script, use `trackFromContentScript`, como no
[guia do Chrome](/pt/guide/install-chrome#_4-track-from-a-popup-or-content-script). O
[exemplo direto](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/wxt-direct)
faz as duas coisas.

## Build para cada loja {#build-for-each-store}

```bash
wxt build                  # Chrome, in .output/chrome-mv3
wxt build -b firefox --mv3 # Firefox, in .output/firefox-mv3
```

O WXT gera o Firefox como Manifest V2, a menos que você diga o contrário. `--mv3` combina com o
resto destes guias. O [assistente de declaração para as lojas](https://analyticstrend.com/tools/store-disclosure)
dá as respostas para a Chrome Web Store e o bloco do Firefox, e a
[página sobre a política das lojas](/pt/guide/store-policy) as explica.
