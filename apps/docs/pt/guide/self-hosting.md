---
description: Como hospedar sua própria cópia do AnalyticsTrend, gratuita e de código aberto sob a AGPL-3.0, com Docker Compose no seu servidor e no seu domínio, da instalação às atualizações.
source: f317df81b38fe363
---

# Auto-hospedagem

O AnalyticsTrend é de código aberto sob a [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE),
e você pode hospedar sua própria cópia de graça, no seu servidor e no seu domínio. Uma cópia
auto-hospedada tem todos os recursos, sem planos, sem limites mensais e sem cobrança, e nunca envia nada
para analyticstrend.com.

Este guia vai de um servidor vazio até o seu primeiro evento contado, e depois cobre o e-mail, o
seu próprio logo, os backups e as atualizações.

## O que você precisa {#what-you-need}

- Um servidor com **Docker Engine**, o plugin **Docker Compose** e **git**.
- Um **domínio** ou subdomínio, como `analytics.example.org`, cujo DNS aponte para o servidor.
- As portas **80** e **443** abertas para a internet. O Caddy, que vem com a cópia, obtém e
  renova sozinho o certificado HTTPS do seu domínio. Os visitantes chegam a ele diretamente:
  um balanceador de carga ou uma CDN na frente faria todos os visitantes compartilharem o
  endereço desse proxy, e com ele a localização e a parte da taxa por endereço.
- Uma **conta SMTP** para o e-mail, de qualquer provedor. Você pode começar sem ela; veja
  [E-mail](#email).

## Instalar {#install}

Clone uma versão publicada e crie o seu arquivo de configurações a partir do exemplo:

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env
```

## Configurar {#configure}

Abra o `.env` e preencha. Gere cada uma das duas chaves com este comando, uma vez para cada:

```bash
openssl rand -hex 32
```

Estas configurações são obrigatórias. Sem elas a cópia não inicia, e diz qual falta.

| Configuração | O que é |
| --- | --- |
| `SESSION_SECRET` | A chave que sela as sessões de login: 64 caracteres hexadecimais do comando acima. Trocá-la desconecta todo mundo. |
| `TWO_FACTOR_KEY` | A chave que sela o segredo do autenticador de cada login, gerada do mesmo jeito e diferente de `SESSION_SECRET`. Defina uma vez: trocá-la invalida o autenticador de todos os logins. |
| `DOMAIN` | O seu domínio, como `analytics.example.org`. O Caddy o serve por HTTPS. |
| `APP_URL` | O endereço em que as pessoas abrem a sua cópia, como `https://analytics.example.org`. |
| `MAIL_FROM` | O remetente dos e-mails da sua cópia, num domínio seu, como `Analytics <no-reply@example.org>`. |
| `ORGANISATION_NAME` | A organização que roda esta cópia, nomeada nas páginas e nos e-mails dela. |
| `ACCEPT_TERMS` | `yes`, depois que você leu e aceita os [termos de auto-hospedagem](https://analyticstrend.com/pt/self-hosting-terms). |

Estas são opcionais:

| Configuração | O que é |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | O usuário, a senha e o nome do banco de dados. O banco só é acessível de dentro da cópia, mas defina uma senha sua. |
| `SMTP_URL` | O seu provedor de e-mail, como `smtp://user:password@smtp.example.org:587`. Veja [E-mail](#email). |
| `TERMS_URL`, `PRIVACY_URL` | Os seus próprios termos e política de privacidade, com link na página de cadastro. Defina os dois ou nenhum. Sem eles, a página de cadastro diz que a sua organização é responsável pelos dados. |
| `BRAND_LOGO`, `BRAND_LOGO_DARK`, `BRAND_COLOUR` | O seu logo e a sua cor principal. Veja [Sua marca](#branding). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Um cliente OAuth seu no Google Cloud, para que os projetos possam [importar do Google Analytics](/pt/guide/import). O endereço de redirecionamento dele é o seu `APP_URL` seguido de `/import/google`. Sem eles, a importação do Google não é oferecida; as do Plausible e do Fathom funcionam de qualquer jeito. |
| `EDITION`, `DEMO` | Deixe os dois vazios. O arquivo Compose de auto-hospedagem sempre roda uma cópia auto-hospedada, e a demonstração é para analyticstrend.com. |

## Iniciar {#start}

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

A primeira inicialização constrói as imagens, o que leva alguns minutos. O banco de dados, a API,
o painel e o Caddy passam então a rodar em segundo plano, e voltam a iniciar com o servidor.

## O primeiro login {#first-sign-in}

Na primeira inicialização, a API escreve um código de configuração no log dela. Encontre-o com:

```bash
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

A linha dá o endereço da sua página de cadastro e um código que começa com `SETUP-`. Abra esse
endereço, cadastre-se com o código e configure o login em duas etapas, que todo login tem.

Esse primeiro login é o **operador** da sua cópia: Admin da primeira conta dela, e o único que
pode abrir as páginas de operador em `/admin`. Assim que ele existe, o código de configuração é
usado e o cadastro se fecha. Todos os outros entram por convite.

Depois crie um projeto, adicione ao seu site ou extensão o trecho que o painel lhe dá e veja os
primeiros eventos chegarem em **Relatórios**.

## Convidar pessoas {#inviting}

Em **Conta → Membros**, escolha **Convidar alguém**, digite o endereço e escolha um papel. O
convite vai por e-mail, e o link dele também é mostrado a você uma vez, para copiar e enviar
você mesmo se o e-mail ainda não estiver configurado. [Membros e papéis](/pt/guide/members-and-roles)
explica o que cada papel pode fazer.

## Sua marca {#branding}

A sua cópia pode mostrar o seu logo e a sua cor no lugar dos do AnalyticsTrend:

1. Coloque os arquivos do seu logo na pasta `brand`, ao lado do `.env`: SVG, PNG ou WebP.
2. Nomeie-os no `.env` como `/brand/` e o nome do arquivo, por exemplo
   `BRAND_LOGO=/brand/logo.svg`, e `BRAND_LOGO_DARK=/brand/logo-dark.svg` para o modo escuro. Sem
   logo escuro, o mesmo é usado nos dois.
3. Defina `BRAND_COLOUR` com a sua cor principal, como `#0a7d4f`. Num tema, claro ou escuro, em
   que ela deixaria o texto difícil de ler, as cores do AnalyticsTrend são usadas no lugar, e o
   log da API diz isso.
4. Aplique a mudança:

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

Os logos são só arquivos: o painel carrega imagens apenas de si mesmo. Uma cópia que
mantém o nome AnalyticsTrend mantém a linha "Powered by AnalyticsTrend";
[a política de nome e logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md)
diz quando uma cópia pode manter esse nome.

## E-mail {#email}

A sua cópia envia e-mails de convites, redefinições de senha, confirmações, redefinições do
login em duas etapas e os relatórios semanais. Defina `SMTP_URL` com o endereço do seu provedor,
com a porta 587, ou `smtps://` e a porta 465:

```text
SMTP_URL=smtp://user:password@smtp.example.org:587
```

Envie do seu próprio domínio em `MAIL_FROM`, e configure os registros SPF e DKIM desse domínio
como o seu provedor pedir, para que o e-mail não seja marcado como spam.

Sem `SMTP_URL`, nenhum e-mail é enviado, e você ainda pode convidar: copie o link de cada
convite quando ele for mostrado. O log da API nomeia cada um, sem o link, então nenhum
link de login fica num log. Para dar acesso a alguém, você mesmo, por exemplo, depois de perder a
senha, crie um link válido por uma hora com:

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
```

## Assistentes de IA {#ai-assistants}

A sua cópia tem o próprio servidor MCP, no seu `APP_URL` seguido de `/mcp`, como
`https://analytics.example.org/mcp`. [Conectar um assistente de IA](/pt/guide/connect-ai)
funciona do mesmo jeito com esse endereço no lugar do de analyticstrend.com.

## Backups {#backups}

Tudo o que a sua cópia conta está no banco de dados dela. Faça backup com regularidade, e antes
de cada atualização:

```bash
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > analytics-backup.sql
```

Guarde também uma cópia do `.env` num lugar seguro: sem o `TWO_FACTOR_KEY` dele ninguém consegue
entrar com o autenticador, e sem o `SESSION_SECRET` todo mundo é desconectado. Guarde a pasta
`brand`, se usar uma.

Para restaurar um backup, inicie sozinho o banco de dados de uma cópia nova, restaure nele e
depois inicie o resto:

```bash
docker compose -f docker-compose.selfhost.yml up -d postgres
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < analytics-backup.sql
docker compose -f docker-compose.selfhost.yml up -d --build
```

## Atualizar {#upgrading}

As versões novas são publicações com etiqueta no
[GitHub](https://github.com/deasil-org/analytics-trend/releases), cada uma com notas do que
mudou. Para atualizar, faça backup primeiro, depois busque a versão e reconstrua:

```bash
git fetch --tags
git checkout v1.0.1
docker compose -f docker-compose.selfhost.yml up -d --build
```

Coloque a versão para a qual você vai no lugar de `v1.0.1`. A API atualiza o banco de dados
sozinha ao iniciar. As correções de segurança vão para a versão mais recente, então fique nela.

## Os termos {#terms}

Dois conjuntos de termos se aplicam a uma cópia auto-hospedada:

- **O código** tem a licença [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE).
  Você pode rodá-lo, alterá-lo e compartilhá-lo. Se você alterá-lo e deixar outras pessoas o
  usarem pela rede, ofereça a elas também o seu código-fonte alterado.
- **Rodá-lo** segue os [termos de auto-hospedagem](https://analyticstrend.com/pt/self-hosting-terms),
  que você aceita com `ACCEPT_TERMS=yes`. Você roda a sua cópia e é responsável pelos dados que
  ela guarda, pela lei de privacidade que se aplica a ela, pela segurança dela e pelos backups
  dela. A Deasil não recebe nada dela.

O nome e o logo AnalyticsTrend seguem
[a política de nome e logo](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md).

## O que uma cópia nunca faz {#what-it-never-does}

- Ela nunca envia nada para analyticstrend.com, nem para ninguém além do provedor de e-mail que
  você escolher. Construir as imagens baixa uma vez o banco de localização e as listas de
  referências; a cópia em funcionamento não busca nada.
- Ela não tem planos, nem limites mensais, nem cobrança. As salvaguardas continuam, como no
  serviço hospedado: 50 eventos por segundo por projeto e 200 nomes de evento, por exemplo.
- Ela cumpre cada [promessa de privacidade](/pt/guide/what-is-analyticstrend) do serviço
  hospedado: nenhum cookie nas pessoas medidas, nenhuma impressão digital, e o endereço IP
  descartado assim que dá um país e uma região.
