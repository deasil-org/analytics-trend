---
description: Criar um projeto, para que serve a chave de escrita, trocá-la e excluir um projeto.
source: 7e13a3988c418966
---

# Projetos e chaves de escrita

Um projeto é um site, uma extensão de navegador ou um aplicativo: um aplicativo móvel, de
desktop, de servidor ou um jogo que envia eventos por HTTP. Cada um tem a própria chave de
escrita, os próprios relatórios e os próprios limites. Uma extensão e o site que a vende são dois
projetos, normalmente na mesma conta.

## Criar um projeto {#creating-a-project}

Em **Projetos**, escolha **Novo projeto**, dê um nome e diga se é um site, uma extensão de
navegador ou um aplicativo. A escolha decide as palavras que os relatórios usam, visitantes para
um site e usuários para os outros, e se instalações e desinstalações são contadas: elas são, para
uma extensão e um aplicativo. É preciso o papel Escrita.

O projeto abre na tela **Instalação**, que mostra a chave de escrita e os passos de instalação
para aquele tipo de projeto. Até o primeiro evento chegar, a Visão geral manda você de volta para
eles.

## A chave de escrita {#the-write-key}

A chave de escrita, que começa com `wk_`, é o jeito de o SDK dizer a qual projeto um evento
pertence. Ela é **pública por definição**: vai dentro da sua extensão ou da sua página, onde
qualquer pessoa pode lê-la. Ela só deixa um navegador *enviar* eventos para aquele único projeto.
Não consegue ler nada de volta e não abre nada na sua conta.

Copie-a em **Instalação** ou **Configurações** para o `init` do SDK. Veja os guias de instalação
para [Chrome](/pt/guide/install-chrome), [Firefox](/pt/guide/install-firefox),
[sites](/pt/guide/install-web) e [aplicativos](/pt/guide/install-app).

## Produção, homologação e desenvolvimento {#production-staging-and-development}

Crie um projeto por ambiente: um projeto de produção e, ao lado dele, um de desenvolvimento (ou
de homologação) na mesma conta. Assim, cliques de teste nunca chegam aos seus números reais, e
cada projeto mantém as próprias metas e a própria cota de nomes de evento, de modo que um build
de depuração que inventa nomes não consegue esgotar a da produção. Escolha a chave de escrita
pela configuração de build, para que um build de release só consiga enviar para a produção:

- **iOS e macOS:** um arquivo `.xcconfig` por configuração (`Debug.xcconfig`,
  `Release.xcconfig`), cada um com a própria chave, lida pelo `Info.plist`:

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
- **Extensões, sites e páginas do Tauri feitos com Vite** (WXT e CRXJS também usam Vite):
  `.env.development` e `.env.production` guardam cada um `VITE_ANALYTICSTREND_WRITE_KEY`, lido
  como `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`. O Plasmo faz o mesmo com variáveis
  `PLASMO_PUBLIC_`.

Um canal beta é diferente: são usuários reais em uma versão que ainda vai sair, então mantenha-o
na produção e diferencie pela versão, como `2.5.0-beta.1`. Veja
[Pré-lançamentos](/pt/guide/versions#pre-releases).

## Limitar quais sites podem enviar eventos {#limit-which-sites-can-send-events}

Como a chave de escrita é pública, alguém pode copiar o seu snippet no próprio site, e os
visitantes dele passam a contar como seus. Cada projeto pode listar quem pode enviar eventos para
ele. Abra as **Configurações** do projeto e preencha **Domínios permitidos**.

- **Um site** lista nomes de host, um por linha. `example.com` permite esse host, em qualquer
  porta e por http ou https. `*.example.com` permite os subdomínios, mas não o próprio
  `example.com`, então liste os dois quando usar os dois. `localhost` pode ser listado para
  testes.
- **Uma extensão** lista os IDs dela: as 32 letras do endereço na Chrome Web Store ou no Edge
  Add-ons. Uma mesma extensão tem um ID diferente em cada loja, então liste os dois.
- **Firefox e Safari** dão a uma extensão um endereço novo a cada instalação, então nenhum ID
  pode ser listado para eles. **Aceitar eventos do Firefox e do Safari** vem ativado por padrão.
  Isso deixa entrar qualquer extensão do Firefox ou do Safari, não só a sua.

Uma lista vazia aceita eventos de qualquer lugar, e é assim que todo projeto começa. Eventos de
qualquer outro lugar são recusados e nada deles é armazenado. O coletor responde
`filtered: "origin"`, então o SDK não tenta de novo.

As configurações também listam de onde vieram os eventos nos últimos 30 dias, com quantos foram
aceitos e quantos foram recusados, e um botão **Permitir** ao lado de cada um. Quando chegam
eventos de mais de um domínio, ou eles são recusados, a visão geral avisa.

**O que isso não consegue fazer.** Isso impede que o seu snippet seja reaproveitado no site de
outra pessoa, e o tráfego avulso de cópias da sua extensão. Não consegue impedir alguém que envia
eventos de um script, porque um script pode dizer que vem de qualquer domínio.

**Enviando de um servidor.** Uma requisição feita fora de um navegador não carrega origem. Assim
que um projeto tem uma lista, essas requisições são recusadas, então um projeto que também recebe
eventos de um servidor deve manter a lista vazia.

## Abrir uma página depois de uma desinstalação {#after-an-uninstall}

Um projeto de extensão pode mandar as pessoas para algum lugar quando elas removem a extensão: uma
página que pergunta o que acharam, ou o que experimentar no lugar. Abra as **Configurações** do
projeto e preencha **Depois de uma desinstalação** com um endereço https.

O link de desinstalação que o SDK registra aponta para o AnalyticsTrend. Quando o navegador o abre,
o AnalyticsTrend conta a desinstalação e depois leva o navegador para a sua página. A sua página não
recebe nada sobre a pessoa: nem chave de escrita, nem identificador anônimo, nem referenciador.
Adicione os seus próprios parâmetros `utm_` ao endereço se quiser ver essas visitas nos relatórios
do seu site.

Se ficar vazio, o navegador abre uma página em branco, como antes. Escolher uma página não muda
como as desinstalações são contadas.

**Só para quem permite dados de uso.** Quando alguém desativou as estatísticas, ou o navegador
envia Global Privacy Control, o SDK apaga o link de desinstalação: nada é contado e nenhuma
página abre.

## Trocar a chave {#rotating-the-key}

Troque a chave em **Configurações** se ela estiver sendo usada para mandar lixo para o seu
projeto. A nova chave funciona na hora e **a antiga deixa de ser aceita na hora**, então toda
cópia instalada que ainda tenha a chave antiga fica em silêncio até ser atualizada. Para uma
extensão, isso significa até seus usuários instalarem uma versão com a nova chave. É por isso que
a tela pede confirmação.

Trocar a chave exige o papel Escrita.

## Excluir um projeto {#deleting-a-project}

Em **Configurações**, um admin pode excluir um projeto digitando o nome dele. Os eventos, os
totais diários e a chave de escrita vão junto. Não dá para desfazer.

## Por quanto tempo os dados são guardados {#how-long-data-is-kept}

Os eventos individuais são guardados por 90 dias e depois excluídos. Os totais diários e as
contagens de usuários ativos são guardados indefinidamente, então o histórico dos relatórios
sobrevive depois que o detalhe expira. A página de [limites](/pt/reference/limits) lista o resto.
