# Casos de uso

## Atores

| Ator | Descrição |
| --- | --- |
| Responsável | Mãe, pai ou outro adulto da família. Cria e aprova tarefas, define prêmios, envia avisos e acompanha tudo. |
| Criança | Cumpre as missões, resgata prêmios, lê avisos e conversa com a família. |
| Sistema | Age sozinho em alguns casos: cria as repetições do dia, paga o grupo e o bônus. |

## Diagrama

![Diagrama de casos de uso do TasKids](img/casos-de-uso.png){height=16cm}

## Descrição dos principais casos de uso

### UC01 Cadastrar a família

- **Ator:** responsável.
- **Fluxo principal:** informa nome, e-mail e senha, e cadastra as crianças. O sistema cria a família, gera um link de acesso para cada criança e mostra o código de recuperação.
- **Alternativos:** e-mail já usado (erro); senha com menos de 8 caracteres (erro).
- **Resultado:** família criada, responsável logado, links e código mostrados uma única vez.

### UC03 Entrar por link de acesso

- **Atores:** criança, responsável sem senha.
- **Pré-condição:** o link foi gerado e entregue.
- **Fluxo principal:** a pessoa abre o link; o sistema confere o código secreto, abre uma sessão e leva à tela inicial do perfil.
- **Alternativo:** link antigo ou inválido (erro; peça um novo).
- **Regra:** RN10.

### UC04 Recuperar a senha

- **Ator:** responsável.
- **Fluxo principal:** informa e-mail, código de recuperação e senha nova. O sistema confere o código, troca a senha, encerra as outras sessões e mostra um código novo.
- **Alternativos:** código incorreto; excesso de tentativas (bloqueio temporário).

### UC05 Proteger com PIN

- **Ator:** responsável.
- **Fluxo principal:** define um PIN em Meu perfil. Depois de 15 minutos sem uso, ou ao tocar em 🔒, a área dos pais pede o PIN antes de qualquer ação.
- **Alternativos:** PIN errado (a janela continua aberta); mais de 5 erros (bloqueio temporário); PIN esquecido (troca com a senha).

### UC09 Criar tarefa (e repetir)

- **Ator:** responsável.
- **Fluxo principal:** escolhe a criança, escreve o título, as moedas e, se quiser, prazo, detalhes, emoji e dias de repetição. O sistema sugere o emoji pelo título.
- **Regra:** com mais de uma criança, ninguém vem escolhido, para a tarefa não ir ao filho errado.
- **Resultado:** a tarefa aparece para a criança (RN08 para as repetições).

### UC10 Montar grupo de tarefas

- **Ator:** responsável.
- **Fluxo principal:** dá um nome ao grupo, escolhe a criança e lista de 2 a 15 tarefas, cada uma com suas moedas. O sistema mostra o total e avisa que o pagamento só vem no fim.
- **Alternativos:** repetir o grupo em dias da semana; prazo.
- **Regras:** RN03 e RN12.

### UC11 Concluir uma missão

- **Ator:** criança.
- **Fluxo principal:** toca em "Terminei!" (ou 📷 para enviar uma foto). A missão vai para "O responsável vai conferir". Se for de um grupo, o cartão do grupo mostra "2 de 3 feitas".
- **Alternativo:** missão devolvida com recado: a criança refaz e envia de novo.

### UC12 Aprovar ou negar

- **Ator:** responsável.
- **Fluxo principal:** vê as tarefas esperando (e a foto, se houver) e aprova ou nega. Em um grupo, aprova todas de uma vez ou nega uma específica.
- **Resultado:** tarefa solta paga na hora; grupo paga a soma quando a última é aprovada; bônus de sequência pode ser pago (RN02, RN03, RN07).

### UC14 Resgatar prêmio e criar meta

- **Ator:** criança.
- **Fluxo principal:** vê a loja com a barra de progresso de cada prêmio, escolhe um como meta e, quando as moedas bastam, confirma o resgate. As moedas saem na hora e o prêmio some da loja dela.
- **Alternativos:** moedas insuficientes (botão mostra quantas faltam); prêmio já resgatado (RN04, RN05).

### UC16 Dar ou tirar moedas

- **Ator:** responsável.
- **Fluxo principal:** escolhe a criança, "dar" ou "tirar (punição)", a quantidade e o motivo. Tirar gera um aviso 👎 para a criança.
- **Alternativo:** não deixa o saldo ficar negativo (RN05, RN06).

### UC18 Enviar aviso e UC19 Confirmar o aviso

- **Ator:** responsável (envia) e criança (confirma).
- **Fluxo principal:** o responsável escolhe uma criança ou todas e escreve o recado (ou usa um atalho). A criança vê o cartão no topo, pode ouvi-lo em voz alta e toca em "Entendi". O responsável passa a ver "Visto".

### UC20 Conversar no chat da família

- **Atores:** responsável e criança.
- **Fluxo principal:** escreve uma mensagem; todos da família a veem em poucos segundos.
- **Alternativos:** mensagem com link (recusada); responsável deixa as crianças só lendo; excesso de mensagens por minuto.
- **Regra:** RN11.

### UC08 Trocar de casa

- **Ator:** criança que mora em duas casas.
- **Pré-condição:** cada responsável cadastrou a criança na própria família e entregou o link dela.
- **Fluxo principal:** a criança abre os dois links no mesmo aparelho e passa a trocar de casa pelo botão 🏠 do topo, sem digitar nada. Cada casa tem as próprias missões, moedas e prêmios.
