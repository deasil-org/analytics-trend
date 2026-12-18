---
description: "O que o AnalyticsTrend mede para sites, extensões de navegador e aplicativos, com cada número que o limita: metas, funis, jornadas, por quanto tempo os dados são guardados, planos, membros e tokens."
source: 4c57225470259681
---

# Recursos e limites

O que todo projeto pode fazer, e os números que o limitam. Cada número é aplicado no produto; os
próprios testes da documentação leem a maioria deles do código, então esta página e o produto não
têm como se desencontrar. O que o coletor aceita, evento a evento, está em
[Limites do coletor](/pt/reference/limits).

## Projetos e tipos {#projects-and-kinds}

| O quê | Detalhe |
| --- | --- |
| Projetos | Ilimitados, em todo plano |
| Tipos | Um site, uma extensão de navegador ou um aplicativo: mobile, desktop, servidor ou jogo |
| Todo tipo tem | Eventos, metas, funis, jornadas, retenção, localizações, dispositivos e idiomas, exportação CSV e MCP, e versões assim que uma versão é enviada |
| Um site acrescenta | Páginas e páginas de entrada, origens, referências e campanhas, visitas, taxa de rejeição e duração das visitas |
| Uma extensão acrescenta | Instalações e desinstalações, no Chrome, nos outros navegadores Chromium e no Firefox |
| Um aplicativo acrescenta | Telas e primeiras telas |

Um site e uma extensão são medidos pelos SDKs deles; um aplicativo envia os eventos por HTTP, sem
SDK (veja [Instalar em um aplicativo](/pt/guide/install-app)).

## Relatórios {#reports}

| Relatório | O que faz | Limites |
| --- | --- | --- |
| [Metas](/pt/guide/goals) | Um evento, um evento com uma propriedade, ou uma página ou as páginas abaixo de uma, com conversões, conclusões e taxa de conversão, e a receita de uma meta de evento em uma moeda | Até 20 por projeto. Uma meta nova conta a partir dos últimos 90 dias. A receita de menos de 5 conversões fica oculta |
| [Funis](/pt/guide/funnels) | Metas em ordem, e quantos visitantes seguiram em cada etapa | Até 10 por projeto, cada um de 2 a 8 etapas, em 1 hora, 1 dia ou 7 dias |
| [Jornadas](/pt/guide/journeys) | O que as visitas fazem em sequência, desde o início, depois de uma etapa ou antes de uma | De 3 a 8 etapas, de 3 a 10 linhas por etapa |
| [Retenção](/pt/guide/reports#retention) | Coortes semanais pela primeira visita, e quantos voltaram a cada semana depois | Precisa de uma semana completa |
| [Origens](/pt/guide/reports#sources) | Canal, origem, mídia, campanha, conteúdo e termo, com visitas, taxa de rejeição, duração e as conversões de uma meta | Uma origem por visitante por dia, a primeira vista |
| [Localizações](/pt/guide/reports#locations) | Países, e regiões em 21 deles | |
| [Dispositivos](/pt/guide/reports#devices) | Navegador, sistema operacional e tipo de dispositivo, por família | Nunca uma versão |

Todo relatório aceita um período de 7, 30 ou 90 dias, 12 meses, todo o período ou dias
personalizados, e todo filtro, e compara o período com o anterior.

## Por quanto tempo cada coisa é guardada {#how-long-what-is-kept}

| Dados | Guardados | Então |
| --- | --- | --- |
| Contagens diárias de visitantes, por cada dimensão | Indefinidamente | Os números de visitantes cobrem qualquer período |
| Totais diários de eventos | Indefinidamente | As contagens de eventos sem filtro cobrem qualquer período |
| Eventos individuais | 90 dias | Funis, jornadas, visitantes por página e contagens de eventos com filtro cobrem os últimos 90 dias |
| Uma conta sem plano | Removida 60 dias depois do fim do teste ou da assinatura | Os projetos e as chaves de escrita ficam |

## Limites de privacidade {#privacy-floors}

| O quê | Detalhe |
| --- | --- |
| Funis e jornadas | Uma etapa ou uma passagem alcançada por menos de 5 visitantes fica oculta, nunca aparece como número |
| Visitas | Com menos de 5 visitas, só a contagem aparece, sem taxa de rejeição nem duração |
| Identidade | Ninguém é identificado: um visitante é um navegador, reconhecido por um identificador aleatório para um projeto ou, em um site com o armazenamento desativado, por um hash que muda todo dia |
| Armazenamento desativado | Os visitantes de um site são contados um dia de cada vez: a retenção, os visitantes novos, e os funis e jornadas que passam da meia-noite só contam os visitantes com um ID guardado |

## Histórico importado {#imported-history}

| O quê | Detalhe |
| --- | --- |
| Fontes | Google Analytics 4 (entrando com o Google), Plausible (a exportação em CSV) e Fathom (um token de API), para um site. Veja [Importar histórico](/pt/guide/import) |
| O que é importado | Totais diários de visitantes, visualizações, visitas, rejeições e duração, por página, página de entrada, fonte, país, região, dispositivo e idioma, e o total diário de cada evento |
| Limites | 5 importações por projeto, uma por vez; cada dia guarda seus 1.000 valores mais frequentes por detalhamento; um arquivo do Plausible de até 50 MB |
| Preço | Grátis em todo plano e durante o teste; nunca conta para os eventos do mês |
| Com um filtro | Fica de fora, e o relatório avisa |

## Planos {#plans}

| O quê | Detalhe |
| --- | --- |
| Eventos por mês | De 100.000 a 5.000.000, conforme o plano. Veja [Planos e uso](/pt/guide/plans-and-usage) |
| Recursos | Todo plano tem todos os recursos |
| Avisos | Os Admins recebem um e-mail em 80% e em 100% do plano |
| Acima do plano | A coleta continua até 120% e depois pausa até o mês seguinte |
| Taxa | 50 eventos por segundo por projeto, picos de 500; 10 por segundo de um mesmo endereço |
| Auto-hospedagem | Grátis e de código aberto sob a AGPL-3.0: hospede sua própria cópia, com todos os recursos e sem limites mensais. Veja [Auto-hospedagem](/pt/guide/self-hosting) |

## Pessoas e acesso {#people-and-access}

| O quê | Detalhe |
| --- | --- |
| Membros | 100 por conta no teste grátis, ilimitados num plano pago, como Leitura, Escrita ou Admin. Um Admin vê todos os projetos; um membro com Leitura ou Escrita vê só os que um Admin escolheu. Veja [Membros e papéis](/pt/guide/members-and-roles) |
| Tokens de acesso | Até 10 por pessoa em cada conta, cada um expirando em uma semana, 2 semanas, um mês ou 6 meses. Um aplicativo conectado pelo Claude ou pelo ChatGPT é um deles |
| Assistentes de IA | Por MCP, ao entrar com a conta ou com um token: os totais que o painel mostra, cada um com um link para a página que os mostra, quais eventos e propriedades um projeto tem, uma verificação de que eventos estão chegando, a busca nesta documentação, projetos criados, e metas e funis criados ou alterados. Nunca eventos brutos nem identificadores. Veja [Conectar um assistente de IA](/pt/guide/connect-ai) |
| Exportações | Toda tabela de relatório em CSV, por qualquer pessoa que possa lê-la; os eventos brutos dos últimos 7, 30 ou 90 dias por um Admin, com os identificadores substituídos |

## E-mails {#emails}

| O quê | Detalhe |
| --- | --- |
| O relatório semanal | Às segundas de manhã, no fuso horário da conta, para cada membro que o ativar |
| O alerta de falta de eventos | Quando um projeto que recebia eventos para de recebê-los por 24 horas, e quando os eventos voltam |
| O alerta de pico de tráfego | No dia em que os visitantes de um projeto chegam ao dobro do dia habitual dele nas últimas quatro semanas, e a pelo menos 100; no máximo uma vez por dia |

Cada membro escolhe os dois alertas para cada conta, em
[Conta → Notificações](/pt/guide/accounts#email-notifications).
