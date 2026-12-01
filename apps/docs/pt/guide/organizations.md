---
description: Verifique o domínio de e-mail da sua empresa para transformar uma conta em uma organização e marcar como Externos os membros de fora.
source: 935bb7a36badd561
---

# Organizações e domínios

Uma conta vira uma **organização** assim que tem um domínio de e-mail verificado. Nada mais muda:
os mesmos projetos, os mesmos membros, os mesmos papéis.

## O que um domínio verificado faz {#what-a-verified-domain-does}

- Membros e convites em aberto com qualquer outro endereço são marcados como **Externo · fora de
  acme.com**, em palavras e não só com uma cor.
- Convidar um endereço fora do domínio pede que você confirme antes, então o endereço pessoal de
  um prestador é sempre uma decisão, nunca um erro de digitação.
- A conta é marcada como **Organização** no seletor de contas.

O que ele **não** faz: ninguém entra só por ter um endereço no domínio, e não é login único. Todo
membro continua sendo convidado por um admin.

Um subdomínio conta como o domínio: `bob@eng.acme.com` está dentro de `acme.com`. Uma conta pode
verificar vários domínios, por exemplo depois de uma mudança de marca, e qualquer pessoa em
qualquer um deles está dentro.

## Adicionar um domínio {#adding-a-domain}

Em **Conta → Domínios**, um admin escolhe **Adicionar domínio** e digita o domínio, como `acme.com`.
Ele começa como **Ainda não verificado**, e há duas formas de comprovar.

Provedores de e-mail públicos, como gmail.com, outlook.com e proton.me, nunca podem ser
reivindicados. Um endereço neles não diz nada sobre a qual organização alguém pertence.

## Verificar por DNS {#verify-by-dns}

Não precisa de aprovação, e o domínio é verificado assim que o registro é encontrado.

1. A tela mostra um registro TXT, cada parte com um botão de copiar:
   - **Nome:** `_analyticstrend.acme.com`
   - **Valor:** `analyticstrend-verify=` seguido de 32 letras e dígitos
2. Adicione um registro TXT com esses dados em quem hospeda o DNS do domínio.
3. Escolha **Verificar o DNS**.

::: tip O campo do nome costuma querer menos que o nome completo
A maioria dos serviços de DNS, como Cloudflare, Namecheap, GoDaddy e o console do Route 53,
acrescenta o domínio para você. Digite só `_analyticstrend` como nome ou host. Digitar o nome
inteiro, `_analyticstrend.acme.com`, muitas vezes vira `_analyticstrend.acme.com.acme.com`, que
nunca é encontrado.
:::

Um registro novo pode levar alguns minutos para aparecer, às vezes mais. Se a verificação não
encontrar nada, espere e tente de novo; ela pode rodar uma vez a cada 10 segundos. Para ver o que
o resto do mundo vê:

```bash
dig +short TXT _analyticstrend.acme.com
# or, on Windows
nslookup -type=TXT _analyticstrend.acme.com
```

O registro só é lido quando você escolhe **Verificar o DNS**, então removê-lo depois não desfaz a
verificação do domínio. Deixá-lo lá não custa nada.

## Verificar por aprovação {#verify-by-approval}

Se você não consegue mudar o DNS do domínio, escolha **Pedir aprovação**. Um operador do
AnalyticsTrend analisa o pedido, junto com quantos dos seus membros já têm um endereço no
domínio, que é o sinal mais forte de que ele é mesmo seu. Você recebe um e-mail com a decisão.

Um pedido recusado mostra o motivo na tela Domínios. Você ainda pode verificar por DNS depois de
uma recusa: a decisão foi sobre o pedido, e um registro publicado comprova sozinho o controle do
domínio.

## Remover um domínio {#removing-a-domain}

**Remover** tira um domínio da conta a qualquer momento, verificado ou não. Se era o único domínio
verificado, a conta deixa de ser uma organização e as marcações de Externo desaparecem.
