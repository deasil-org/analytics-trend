---
description: Criar conta, entrar e como logins, contas e projetos se encaixam no AnalyticsTrend.
source: 3ff85fb62f445bf2
---

# Sua conta

O AnalyticsTrend mantém três coisas separadas:

- Um **login** é você: um endereço de e-mail e uma senha.
- Uma **conta** é quem é dono dos dados: uma empresa, uma equipe ou só você. Ela tem projetos e
  membros.
- Um **projeto** é uma coisa que você mede: um site ou uma extensão de navegador. Ele pertence a
  uma conta.

Um mesmo login pode pertencer a várias contas, com um [papel](/pt/guide/members-and-roles)
diferente em cada uma. O desenvolvedor freelancer que instrumenta as extensões de três clientes
tem um login e três contas, e nunca vê os números de um cliente enquanto trabalha na conta de
outro.

## Criar conta {#signing-up}

Qualquer pessoa pode criar uma conta em analyticstrend.com. Você escolhe um endereço de e-mail,
uma senha de pelo menos 12 caracteres e um nome para sua primeira conta. Você vira o admin dela.

Em seguida chega um e-mail de confirmação. Até você abrir o link dele e escolher **Confirmar**,
pode usar tudo, menos convidar pessoas. Se ele não chegar, o painel oferece enviar outro: mais
dois por dia, três contando o primeiro.

Alguém convidado para uma conta existente cria a conta pelo [link de
convite](/pt/guide/members-and-roles#accepting-an-invitation), que cria o login da pessoa quando
ela entra. Ela também recebe um e-mail de confirmação, porque quem enviou o convite também viu o
link.

## Entrar e sair {#signing-in-and-out}

Todo login entra com a senha e um código de 6 dígitos de um app autenticador, como Google
Authenticator, 1Password ou Authy. Você o configura ao criar a conta ou ao aceitar um convite;
um login criado antes do login em duas etapas existir o configura na próxima entrada. A
configuração mostra um QR code e a mesma chave em texto, para que um app ou um gerenciador de
senhas use qualquer um dos dois, e depois dez **códigos de recuperação**: guarde-os em um lugar
seguro, porque cada um deixa você entrar uma vez se perder o app. Um gerenciador de senhas que
guarde a chave pode preencher o código, e o formulário se envia sozinho.

Marcar **Confiar neste navegador por 30 dias** deixa esse navegador pular o código até lá. Trocar
a senha, mudar para um novo autenticador ou escolher **Esquecer os navegadores confiáveis** em
**Conta → Geral** encerra essa confiança em todos os lugares. Deixe desmarcado em um computador
compartilhado.

Em **Conta → Geral**, o painel **Login em duas etapas** mostra quantos códigos de recuperação
restam, cria novos e muda você para um novo autenticador; cada ação pede um código atual. O
login em duas etapas não pode ser desativado.

**Perdeu seu autenticador?** Use um código de recuperação. Se eles também acabaram, um Admin da
sua conta pode redefini-lo em **Membros**, e você o configura de novo na próxima entrada. Sem um
Admin a quem pedir, escolha **Perdeu seu autenticador?** depois da senha: enviamos um link por
e-mail e, assim que você o confirma, o login em duas etapas é removido depois de 7 dias. Cada
Admin das suas contas é avisado e pode cancelar, e você também, entrando com um código. A espera
é o que impede alguém que só tem a sua senha e a sua caixa de entrada. Se você também não
consegue mais acessar seu e-mail, recupere primeiro o seu endereço de e-mail.

Uma sessão dura 24 horas a partir do login, por mais que seja usada. Depois de 10 senhas erradas
para um mesmo e-mail, ou 30 de um mesmo endereço, entrar fica bloqueado por 15 minutos.

Se você esquecer a senha, escolha **Esqueceu a senha?** na página de login. O e-mail traz um
link que funciona uma vez, por uma hora. No máximo três links são enviados para um mesmo
endereço por hora, e a página responde do mesmo jeito tenha ou não o endereço um login, então ela
não serve para descobrir quem tem.

Definir uma nova senha desse jeito encerra todas as sessões que entraram com a antiga, o que
também faz disso o jeito de cortar o acesso de um notebook perdido.

## Trabalhando em várias contas {#working-in-several-accounts}

A conta em que você está trabalhando aparece no topo da barra lateral. Escolha-a para mudar para
outra ou para criar uma conta nova. Uma conta com um domínio de e-mail verificado aparece ali
marcada como **Organização**; veja [organizações e domínios](/pt/guide/organizations).

Uma conta nova começa vazia, com você como admin. Em uma instalação onde o cadastro é por código
de convite, criar uma também exige um código.

Um link para um projeto abre na conta desse projeto, então um link que um colega envia funciona
mesmo que você estivesse trabalhando em outra conta, desde que seja membro da dele.

## Notificações por e-mail {#email-notifications}

Três e-mails podem trazer notícias dos seus projetos, cada um escolhido por você para cada conta
a que pertence, em **Conta → Notificações**:

- **O relatório semanal.** Um resumo curto de cada projeto que você vê na conta, nas manhãs de segunda-feira
  no fuso horário da conta: visitantes ou usuários em relação à semana anterior, eventos e os três
  principais, instalações e desinstalações para uma extensão, principais origens para um site, e
  um link para cada projeto. Ele fica desativado até você ativá-lo, e a página de projetos o
  oferece.
- **O alerta de falta de eventos.** Um e-mail quando um projeto que recebia eventos para por 24
  horas, o que costuma significar que uma versão quebrou o envio, e outro quando os eventos voltam
  a chegar. Ele vem ativado para admins e membros com o papel Escrita, e desativado para leitores,
  até você escolher.
- **O alerta de pico de tráfego.** Um e-mail no dia em que os visitantes de um projeto, ou os
  usuários, chegam ao dobro do dia habitual das últimas quatro semanas, e a pelo menos 100,
  verificado a cada hora em dias UTC. Para um site, ele diz de onde vieram e onde chegaram. No
  máximo um por dia por projeto, e nenhum para um projeto com menos de uma semana de histórico.
  Ativado para admins e membros com Escrita, desativado para leitores, até você escolher.

Os três vão só para um endereço confirmado e trazem números e nomes de projetos, nada sobre as
pessoas que seus projetos medem. Cada um tem um link que desativa aquele e-mail para aquela
conta, sem entrar, e os apps de e-mail que mostram o próprio botão de cancelar inscrição usam o
mesmo link.

## Renomear, sair e excluir {#renaming-leaving-and-deleting}

Tudo isso fica em **Conta → Geral**.

- **Renomear** a conta. Só admins. Os membros veem o novo nome na hora.
- **Sair** da conta. Qualquer um pode, menos o último admin, que precisa primeiro tornar outra
  pessoa admin. Uma conta nunca fica sem um.
- **Excluir** a conta. Só admins, e você digita o nome dela para confirmar. Todos os projetos vão
  junto, com todos os eventos e o histórico. Os membros mantêm seus logins e suas outras contas.
  Cada admin recebe um e-mail quando ela já foi excluída. Não dá para desfazer.

## O que o AnalyticsTrend guarda sobre você {#what-analyticstrend-keeps-about-you}

Seu endereço de e-mail, um hash da sua senha, a chave do seu autenticador, criptografada, seus
códigos de recuperação, em hash, as contas a que você pertence e o idioma em que você lê o painel
e os e-mails dele. Nada sobre as pessoas que seus projetos medem as identifica; veja [o que ele
coleta](/pt/guide/what-is-analyticstrend#what-it-collects).
