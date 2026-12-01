---
description: Enviar eventos de um aplicativo mobile, desktop, de servidor ou de jogo por HTTP, sem SDK, e o que responder nos formulários de privacidade da App Store e do Google Play.
source: 18ecde0527135c30
---

# Instalar em um aplicativo

Um aplicativo mobile, desktop, de servidor ou de jogo não precisa de SDK. Ele envia os eventos ao
[coletor](/pt/reference/collector-api) por HTTP, em um único lote JSON, e eles chegam aos mesmos
relatórios que os de um site ou de uma extensão. Cada plataforma abaixo tem um exemplo executável
que faz as mesmas quatro coisas, para que dê para compará-los linha a linha: ele lê a chave de
escrita, guarda um identificador anônimo aleatório, envia os eventos em um único lote e tenta de
novo um envio que falhou com os mesmos ids de evento.

## 1. Crie um projeto de aplicativo {#_1-create-an-app-project}

Em **Projetos**, escolha **Novo projeto** e depois **Um aplicativo**. A tela **Instalação** dele
mostra a chave de escrita e o código para cada linguagem abaixo com a chave já incluída. Um projeto
de aplicativo aceita requisições de qualquer lugar, com ou sem cabeçalho `Origin`: a chave de
escrita é a credencial dele, e ela só pode [escrever](/pt/guide/projects#the-write-key).

## 2. Envie um lote {#_2-send-a-batch}

```json
{
  "writeKey": "wk_your_key_here",
  "client": "app",
  "clientVersion": "my-app-1.0.0",
  "appVersion": "2.4.0",
  "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
  "os": "iOS",
  "deviceType": "mobile",
  "events": [
    { "id": "0b6f4c2e-7a1d-4f0e-9c8b-2d3e4f5a6b7c", "name": "app_opened", "ts": "2026-10-15T09:00:00.000Z" }
  ]
}
```

Envie com `POST` para `https://analyticstrend.com/v1/collect` com `content-type: application/json`.

- **`client`** é sempre `"app"`.
- **`appVersion`** é a versão do seu próprio aplicativo, para diferenciar as versões em
  [Versões](/pt/guide/versions).
- **`os`** e **`deviceType`** dizem onde o aplicativo roda, porque o User-Agent de um aplicativo
  nativo não nomeia nenhum dos dois. `os` é `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"`
  ou `"ChromeOS"`, e `deviceType` é `"mobile"`, `"tablet"` ou `"desktop"`. Nunca uma versão nem um
  modelo. Um valor fora dessas listas é deixado de fora, não recusado. Um aplicativo em uma webview,
  como um aplicativo Tauri, também pode enviá-los; o User-Agent da webview é usado primeiro.
- **O `id` de cada evento** é criado uma vez, quando o evento acontece. Tente de novo um erro de
  rede ou um `5xx` com o mesmo corpo, para que o coletor guarde cada evento uma única vez. Não tente
  de novo um `4xx`: reenviá-lo não ajudaria.

Os nomes de eventos seguem as [regras de nomes](/pt/guide/naming), e todo limite está na página de
[limites](/pt/reference/limits).

## iOS e macOS {#ios-and-macos}

O [exemplo em Swift](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-swift)
é um único arquivo para copiar em um aplicativo iOS ou macOS. Ele usa só `URLSession`, guarda o
identificador anônimo em um arquivo (um aplicativo o guarda em `UserDefaults`) e declara `"iOS"` ou
`"macOS"` na compilação, com o iPad como tablet. Envie a partir de uma tarefa em segundo plano para
que a interface nunca espere pela rede.

## Android {#android}

O [exemplo em Kotlin](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-kotlin)
usa `HttpURLConnection`, que o Android tem, então a classe `Analytics` dele funciona sem mudanças em
um aplicativo Android. Guarde o identificador anônimo em `SharedPreferences` e envie fora da thread
principal, por exemplo a partir de uma corrotina em `Dispatchers.IO` ou de um job do `WorkManager`.

## Aplicativos desktop {#desktop-apps}

- **Tauri:** o [exemplo em Tauri](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-tauri)
  envia pelo lado Rust do aplicativo. A página chama um comando `track`, e o identificador anônimo
  fica na pasta de dados do aplicativo.
- **Rust:** o [exemplo em Rust](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-rust)
  é o mesmo cliente sozinho, para qualquer aplicativo nativo.
- **.NET:** o [exemplo em C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
  usa `HttpClient`, para um aplicativo WPF, WinUI ou .NET MAUI.

## Servidores {#servers}

Os exemplos em [Node](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-node)
e [Python](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-python)
enviam de um servidor, só com a biblioteca padrão. Um servidor envia `"location": false`, porque o
endereço dele não é o do usuário, e não envia `os` nem `deviceType`, porque o sistema dele também
não é o do usuário. Quando age por um dos usuários do seu aplicativo, ele envia o identificador
anônimo desse usuário, para que o evento se junte ao resto da atividade dele.

## Jogos {#games}

O [exemplo em C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
serve para Unity: guarde o identificador anônimo em `PlayerPrefs` e envie com `UnityWebRequest`. O
lote é o mesmo.

## O identificador anônimo {#the-anonymous-id}

O identificador anônimo é como o AnalyticsTrend conta as pessoas, então crie-o uma vez, de forma
aleatória (um UUID), guarde-o e envie sempre o mesmo. Nunca use um endereço de e-mail, um id de
conta, o identificador de publicidade (o IDFA no iOS, o ID de publicidade no Android),
`identifierForVendor` ou o Android ID. Qualquer um deles tornaria os seus dados pessoais, e poderia
ser cruzado com outros dados de um jeito que um valor aleatório não pode.

## Telas {#screens}

Quando uma tela aparece, envie um evento `screen_view` com o nome da tela como `$screen`:

```json
{ "id": "…", "name": "screen_view", "ts": "2026-10-17T09:00:02.000Z", "props": { "$screen": "Note editor" } }
```

Envie onde a tela aparece: no `onAppear` de uma view SwiftUI, no `onResume` de uma activity Android
ou em um destino Compose, em uma janela ou rota desktop, ou no carregamento de uma cena de jogo.
Todos os exemplos acima têm um `screen()` que faz isso.

Dê a cada tela o nome que você usaria com um colega, o mesmo toda vez que ela aparece: `Notes`,
`Note editor`, `Settings › Account`. O nome é guardado como enviado, até 128 caracteres, então
`NoteEditor` e `Note editor` são duas telas. **Nunca** coloque o nome de uma pessoa, o título de
uma nota, um endereço de e-mail ou um id no nome de uma tela: ele ficaria guardado com a sua
análise.

O seu aplicativo passa então a ter [Telas](/pt/guide/reports#screens) onde um site tem Páginas, com
**Telas**, as mais vistas, e **Primeiras telas**, a tela em que o dia de cada usuário começou. Uma
tela pode ser uma [meta](/pt/guide/goals#the-kinds), e [Jornadas](/pt/guide/journeys) pode mostrar
só telas. Um servidor não tem telas, então não envia nenhuma.

## Desinstalações {#uninstalls}

O primeiro evento de um usuário é a instalação, mostrada na Visão geral como
**Instalações (primeiras aberturas)**. Uma desinstalação é contada quando o seu aplicativo envia um
evento `uninstall`. Um desinstalador desktop pode enviar um antes de remover o aplicativo; um
aplicativo mobile é removido sem executar nada, então aplicativos iOS e Android nunca enviam um.

## Produção, homologação e desenvolvimento {#production-staging-and-development}

Envie os builds de desenvolvimento e de homologação para um projeto próprio, para que execuções de
teste nunca contem como usuários. Escolha a chave de escrita pela configuração de build:

- **iOS e macOS:** um arquivo `.xcconfig` por configuração (`Debug.xcconfig`,
  `Release.xcconfig`), cada um com a sua chave, lida via `Info.plist`:

  ```
  // Debug.xcconfig
  ANALYTICSTREND_WRITE_KEY = wk_your_development_key
  ```

  ```swift
  let writeKey = Bundle.main.object(forInfoDictionaryKey: "AnalyticsTrendWriteKey") as! String
  ```

  com `AnalyticsTrendWriteKey` definido como `$(ANALYTICSTREND_WRITE_KEY)` no `Info.plist`.
- **Android:** um `buildConfigField` por tipo de build, com `buildFeatures { buildConfig = true }`:

  ```kotlin
  buildTypes {
      debug { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_development_key\"") }
      release { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_production_key\"") }
  }
  ```

  e depois `BuildConfig.ANALYTICSTREND_WRITE_KEY`.
- **Extensões, sites e páginas Tauri feitos com Vite** (WXT e CRXJS também usam):
  `.env.development` e `.env.production` têm cada um `VITE_ANALYTICSTREND_WRITE_KEY`, lido como
  `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`. O Plasmo faz o mesmo com variáveis
  `PLASMO_PUBLIC_`.

Mais sobre isso em [Projetos](/pt/guide/projects#production-staging-and-development). Testadores
beta são usuários reais: mantenha-os na produção, com um pré-lançamento como `2.5.0-beta.1`.

## Privacidade na App Store e no Google Play {#app-store-and-google-play-privacy}

O que o AnalyticsTrend coleta, para os formulários de privacidade das lojas. Os seus próprios
eventos podem coletar mais: responda por eles também.

**Os App Privacy details da Apple:**

- **Identifiers: Device ID**, pelo identificador anônimo aleatório. Não vinculado à identidade do
  usuário e não usado para rastreamento.
- **Usage Data: Product Interaction**, pelos eventos que você envia. Não vinculado à identidade do
  usuário e não usado para rastreamento.
- **Location: Coarse Location**, só se você deixar a localização ligada. Deixe de fora quando todo
  lote enviar `"location": false`.
- A finalidade de cada um é **Analytics**.

**O formulário Data safety do Google Play:**

- **App activity: App interactions**, pelos eventos que você envia.
- **Device or other IDs**, pelo identificador anônimo aleatório.
- **Location: Approximate location**, só se você deixar a localização ligada.
- Cada um é coletado, não compartilhado, para **Analytics**, e criptografado em trânsito. Nenhum é
  vinculado à identidade do usuário.

## Confira {#verify-it}

Rode o seu aplicativo e confira a tela Eventos do seu painel. Para testar um lote sem projeto, o
repositório de exemplos tem um coletor simulado que confere cada lote com as próprias regras do
coletor.
