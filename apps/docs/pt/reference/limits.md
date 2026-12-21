---
description: "Todos os limites que o coletor do AnalyticsTrend aplica: nomes de eventos, tamanho das propriedades, lotes, eventos por mês e taxa de envio, e o que acontece em cada um."
source: ab705e80c40ca25c
---

# Limites do coletor

Todo limite desta página é aplicado pelo coletor e compartilhado com os dois SDKs a partir de uma
única definição, então o número documentado e o número aplicado não têm como se desencontrar.

| Limite | Valor | O que acontece no limite |
| --- | --- | --- |
| Nome de evento | `^[a-z0-9_]{1,64}$` | Recusado e informado; o resto do lote é aceito mesmo assim |
| Propriedades por evento | 2.048 bytes de JSON | O evento é recusado e informado |
| Eventos por lote | 100 | O SDK divide filas maiores automaticamente |
| Eventos por mês | Conforme o plano: de 100.000 a 5.000.000 | Avisos em 80% e 100%; a coleta pausa acima de 120% até o mês seguinte. Veja [Planos e uso](/pt/guide/plans-and-usage) |
| Eventos por segundo, por projeto | 50 por segundo, picos de 500 | Resposta `429` com `Retry-After`; os SDKs tentam de novo |
| Eventos por segundo, de um mesmo endereço para um projeto | 10 por segundo, picos de 200 | Resposta `429` com `Retry-After`; os SDKs tentam de novo |
| Nomes de eventos distintos por projeto | 200 | Nomes novos acima do teto são recusados e informados |
| Tamanho da chave de escrita | 64 caracteres | Maior é recusado |
| Tamanho do identificador anônimo | 64 caracteres | Maior é recusado |
| Diferença de relógio | 7 dias para cada lado | Além disso, o evento é recusado em vez de ser arquivado no dia errado |
| Profundidade da fila | 500 eventos | Os mais antigos são descartados primeiro |
| Tamanho de um valor capturado | 64 caracteres | Cortado pelo SDK antes do envio |
| Tamanho de um caminho capturado | 128 caracteres | Cortado pelo SDK antes do envio |
| Retenção dos eventos brutos | 90 dias | Depois são excluídos. As consolidações diárias são mantidas indefinidamente |
| Dados de uma conta sem plano | Removidos 60 dias depois do fim do teste ou da assinatura | Os projetos e as chaves de escrita ficam. Veja [Quando um teste termina](/pt/guide/plans-and-usage#when-a-trial-ends) |

## Por que os valores capturados têm limite {#why-captured-values-are-bounded}

As propriedades que o SDK captura para você saem do mesmo orçamento de 2.048 bytes que as suas
próprias propriedades. Sem limite, um link que alguém marcasse com cinco kilobytes de UTM faria o
seu evento passar desse limite e ser recusado: os seus dados perdidos pela nossa conveniência. Com
os tamanhos acima, todo o conjunto capturado cabe em metade do orçamento, e o resto é seu.

Os caminhos têm o limite mais longo porque cortar um caminho é pior do que encurtar um valor: duas
páginas diferentes que compartilham um prefixo longo virariam uma só linha em todo relatório,
enquanto um rótulo de campanha cortado continua reconhecível.

## As recusas são por evento, não por lote {#rejections-are-per-event-not-per-batch}

Um evento malformado não faz perder os noventa e nove que viajavam com ele. O coletor os filtra,
aceita o resto e informa o que descartou e por quê.

Só um **envelope** malformado (uma chave de escrita errada, um campo client faltando) faz recusar a
requisição inteira, porque nesse caso nada nela pode ser atribuído a ninguém.

## Por que o teto de nomes distintos existe {#why-the-distinct-name-cap-exists}

Duzentos é generoso para eventos com nome e logo restritivo para os gerados. O teto existe para
pegar cedo `saved_session_${id}`, antes que um projeto tenha cem mil nomes de eventos pelos quais
ninguém consegue agrupar. Veja [os nomes](/pt/guide/naming#the-distinct-name-limit).

## Por que a janela de diferença de relógio é de sete dias {#why-the-clock-skew-window-is-seven-days}

Porque uma fila durável significa que eventos chegam atrasados por design: um notebook offline, um
service worker suspenso, um dispositivo com o relógio errado. Sete dias cobrem os três. As
consolidações são recalculadas o bastante para trás para incluir tudo o que a janela admite, então
um evento atrasado ainda cai no dia certo em vez de ser aceito e nunca contado.
