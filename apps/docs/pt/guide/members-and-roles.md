---
description: Convidar pessoas para uma conta, o que cada papel pode fazer, quais projetos cada membro vê e como o último admin é protegido.
source: fd2500a14fb17054
---

# Membros e papéis

No teste grátis, uma conta comporta 100 pessoas, contando os convites em aberto: você e mais 99.
Revogar um convite ou remover um membro libera um lugar. Uma conta num plano pago tem membros
ilimitados.

Um mesmo login pode pertencer a várias contas. Troque de uma para outra pelo nome da conta no
topo da barra lateral.

## Papéis {#roles}

Todo membro tem um de três papéis em cada conta a que pertence.

| Ação | Leitura | Escrita | Admin |
|---|---|---|---|
| Ver todos os relatórios e configurações dos seus projetos | ✓ | ✓ | ✓ |
| Ver a chave de escrita dos seus projetos | ✓ | ✓ | ✓ |
| Ver os membros e os convites em aberto | | | ✓ |
| Ver o uso | | | ✓ |
| Criar um projeto; trocar uma chave de escrita | | ✓ | ✓ |
| Excluir um projeto | | | ✓ |
| Convidar pessoas; mudar papéis; remover membros | | | ✓ |
| Adicionar e verificar domínios | | | ✓ |
| Renomear ou excluir a conta | | | ✓ |

Um Admin vê todos os projetos da conta. Um membro com Leitura ou Escrita vê só os projetos que um
Admin escolheu para ele: veja [escolher os projetos de um membro](#choosing-a-members-projects).

A cobrança também vai ser só para admins quando chegar. Até lá, toda conta está no teste grátis.

Ver a chave de escrita não é um privilégio que valha proteger: ela é [pública por
definição](/pt/guide/projects#the-write-key), e qualquer pessoa com a sua extensão instalada pode
lê-la.

Uma conta sempre tem pelo menos um admin. O último admin não pode sair, ser removido nem ser
rebaixado até que outra pessoa vire admin.

## Convidar alguém {#inviting-someone}

Em **Conta → Membros**, um admin escolhe **Convidar alguém** e digita um endereço de e-mail, um
papel e, para Leitura ou Escrita, os projetos que a pessoa vai ver. Leitura é o padrão, porque é o
mais seguro de entregar por engano.

Convidar espera o seu próprio endereço de e-mail ser confirmado. Até lá, o painel avisa, com um
botão que envia um novo link de confirmação.

O AnalyticsTrend envia o convite por e-mail para aquele endereço, nomeando a conta, o papel e
você, e a resposta chega para você. A tela diz se o e-mail saiu e mostra o link uma vez de
qualquer forma, para você mesmo enviá-lo se o e-mail cair no spam. O link:

- funciona uma vez, por 7 dias;
- funciona só para o endereço para o qual foi criado;
- para de funcionar assim que você escolhe **Revogar**.

**Renovar o link** e **Revogar** ficam no menu no fim da linha de cada convite aberto.
**Renovar o link** cria um link novo com mais 7 dias, envia por e-mail e desativa o antigo.

Para que os convites não virem um jeito de lotar a caixa de entrada de um desconhecido, o
AnalyticsTrend escreve para um mesmo endereço no máximo três vezes por dia a partir de uma conta,
uma conta escreve no máximo 50 vezes por dia no total, e todas as contas juntas no máximo 200
vezes por dia. Passado qualquer limite, o link continua sendo criado e mostrado, só não é enviado
por e-mail.

Se a conta é uma [organização](/pt/guide/organizations), convidar um endereço fora dos domínios
verificados pede que você confirme antes, e o membro é marcado como **Externo**.

## Aceitar um convite {#accepting-an-invitation}

Abrir o link mostra a conta, o papel e quem o enviou.

- **Ainda sem login:** escolha uma senha e pronto. Nenhum código de convite é necessário. Em
  seguida chega um e-mail de confirmação, e convidar outras pessoas espera por ele, porque quem
  convidou você também viu o link.
- **Já tem um login:** entre, e o convite adiciona a conta às que você já tem.
- **Conectado como outra pessoa:** a página diz para qual endereço é o convite. Saia e entre de
  novo com esse endereço.

## Mudar papéis e remover membros {#changing-roles-and-removing-members}

Um admin muda o papel de qualquer pessoa com **Editar**, no menu no fim da linha dela, e a remove
com **Remover** no mesmo menu, que pergunta antes. Um membro removido mantém o login e as outras
contas; ele só deixa de ver esta. Para você mesmo sair de uma conta, use **Conta → Geral**.

### Redefinir o login em duas etapas de um membro {#resetting-a-member-s-two-factor-sign-in}

A coluna **Duas etapas** mostra o login em duas etapas de cada membro: **Ativado**,
**Ainda não configurado** para quem não entrou desde que ele chegou, ou **Redefinido em** e uma data
enquanto uma redefinição pedida por e-mail aguarda. Para um membro que perdeu o autenticador e os
códigos de recuperação, um admin escolhe **Redefinir o login em duas etapas** no menu dele e
confirma: o membro sai de todas as sessões e configura um novo autenticador na próxima entrada. A
senha dele continua sendo necessária, então uma redefinição nunca deixa outra pessoa entrar. Um
login é uma pessoa em todas as contas a que pertence, então a redefinição vale em todo lugar onde
ela entra.

Quando um membro pede uma redefinição por e-mail, todos os admins das contas dele recebem um e-mail,
e a redefinição espera 7 dias. Se algo parecer estranho, escolha **Cancelar a redefinição** no menu
dele. O seu próprio login em duas etapas fica em **Conta → Geral**. Veja
[entrar e sair](/pt/guide/accounts#signing-in-and-out).

## Escolher os projetos de um membro {#choosing-a-members-projects}

Um Admin vê todos os projetos da conta, inclusive os criados depois. Um membro com Leitura ou
Escrita vê só os projetos da lista dele. Um admin os marca em **Projetos** ao convidar alguém, e os
muda com **Editar**, no menu do membro. A coluna **Projetos** em **Conta → Membros** diz **Todos**
para um Admin, ou quantos projetos cada um dos outros tem.

- **Todos os projetos** marca todos os projetos que existem agora. Um projeto criado depois não é
  adicionado: um admin o adiciona na página do membro.
- Um membro com Escrita que cria um projeto o recebe na lista dele.
- Um projeto que não está na lista de um membro não existe para ele: as páginas, os links e a API
  respondem como se ele não existisse. Os e-mails e os tokens de acesso do membro cobrem só os
  projetos dele.
- Um membro com Leitura ou Escrita não vê nada da conta como um todo: nem os membros, nem os
  convites, nem o uso.
- Tornar alguém Admin dá a essa pessoa todos os projetos. Mudar um Admin para Escrita ou Leitura
  mantém marcados todos os projetos que existem naquele momento; desmarque os que ele não deve
  mais ver.
- Um convite dá os projetos para os quais foi feito, e nenhum outro, mesmo quando o link é
  renovado. Se todos forem excluídos antes de ele ser aceito, a página do convite diz que o
  projeto não está mais disponível, e o convite não pode ser aceito. Convide a pessoa de novo para
  outro projeto.

Uma agência pode manter uma só conta para todos os clientes, e convidar cada cliente como membro
com Leitura que vê só os próprios sites.

## Tokens de acesso {#access-tokens}

Um token de acesso pessoal deixa um assistente de IA ler os relatórios dos projetos que o dono vê nesta
conta, por MCP e, se o
dono quiser, criar projetos e criar e alterar metas e funis. Admins sempre podem criar um. Os demais
podem assim que um Admin permitir: em **Conta → Membros**, a coluna **Tokens de acesso** diz se cada
membro pode usá-los, e **Editar**, no menu do membro, tem a chave **Permitir tokens de acesso**.

Desativar exclui na hora os tokens daquele membro nesta conta, como removê-lo faz. O mesmo
acontece ao mudar um Admin para Escrita ou Leitura; depois, permita os tokens de acesso para que
ele possa criar novos. Um Admin vê os tokens de todos os membros em **Conta → Tokens de acesso**,
e pode revogar qualquer um. Um token nunca faz mais do que o papel do dono: o token de um membro
de Leitura só lê. Veja [conectar um assistente de IA](/pt/guide/connect-ai).
