<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->

## Resultado da suíte automatizada

Suíte automatizada da API (`node --test`, em `backend/tests`), executada em 20 de dezembro de 2026 às 23:28 com Node 22.24.0.

| Total | Passaram | Falharam |
| --- | --- | --- |
| 79 | 79 | 0 |

Os testes sobem a API de verdade (servidor HTTP e banco em memória) e fazem chamadas reais, como o navegador faria.

| # | Cenário testado | Resultado |
| --- | --- | --- |
| 1 | cadastro cria família, responsável e membros com link | passou |
| 2 | validações do cadastro e login | passou |
| 3 | login errado devolve 401 genérico e bloqueia após muitas tentativas | passou |
| 4 | sem token é 401; criança não acessa rotas de responsável | passou |
| 5 | fluxo completo: criar, concluir, aprovar, pontos, resgatar, entregar | passou |
| 6 | tarefa negada volta para a criança refazer | passou |
| 7 | uma família nunca enxerga nem altera dados de outra | passou |
| 8 | gestão da família: link novo invalida o antigo; não remove a si mesmo | passou |
| 9 | alterar senha exige a atual e encerra as outras sessões | passou |
| 10 | perfil: troca nome e foto, valida e remove a foto | passou |
| 11 | criança só enxerga e faz o que o responsável distribuiu para ela | passou |
| 12 | logout encerra a sessão | passou |
| 13 | recompensa resgatada some da loja: cada criança resgata uma vez e pode haver prêmio só para uma | passou |
| 14 | remover uma criança leva junto as recompensas feitas só para ela | passou |
| 15 | repetição cria a tarefa de hoje uma única vez e limpa as esquecidas de ontem | passou |
| 16 | bônus de 3 dias seguidos é dado uma vez por sequência | passou |
| 17 | ajuste manual de moedas e extrato | passou |
| 18 | meta: a criança escolhe um prêmio, e some da meta quando resgata | passou |
| 19 | foto-prova: só o responsável vê, e some quando ele decide | passou |
| 20 | emoji da tarefa e avatar de bichinho | passou |
| 21 | PIN trava a área dos pais depois de um tempo parado ou ao bloquear | passou |
| 22 | apagar a família remove tudo e exige a senha | passou |
| 23 | painel traz uma linha por criança, com a semana de cada uma | passou |
| 24 | modo demonstração só existe quando ligado, e o site é entregue sem vazar arquivos do servidor | passou |
| 25 | código de recuperação: troca a senha uma vez, derruba as sessões e entrega um código novo | passou |
| 26 | código de recuperação novo exige a senha, e o antigo deixa de valer | passou |
| 27 | limite de tentativas na recuperação | passou |
| 28 | quem esqueceu o PIN prova com a senha da conta, mas o desbloqueio só aceita o PIN | passou |
| 29 | grupo de tarefas: valida o que é enviado | passou |
| 30 | grupo de tarefas: as moedas só chegam quando TODAS as tarefas estão aprovadas | passou |
| 31 | grupo de tarefas: aprovar o grupo todo de uma vez, e negar uma tarefa segura as moedas | passou |
| 32 | excluir um grupo leva as tarefas junto | passou |
| 33 | grupo que se repete: cria o do dia uma vez, tira o de ontem que ninguém tocou, e para ao excluir | passou |
| 34 | o painel mostra as moedas ganhas na semana de cada criança, inclusive as de grupos | passou |
| 35 | chat da família: só quem é da família lê, sem links, com pausa para as crianças | passou |
| 36 | chat guarda só as últimas 500 mensagens e limita o excesso por minuto | passou |
| 37 | avisos: o responsável manda um recado, a criança confirma, e ninguém mais mexe | passou |
| 38 | tirar moedas é uma punição: vira aviso 👎 para a criança, com o motivo e as moedas | passou |
| 39 | remover uma criança leva junto os avisos e as mensagens dela | passou |
| 40 | cadastro só vira conta depois do código do e-mail | passou |
| 41 | código do e-mail: erra demais e some, vence com o tempo e não se pede de novo em menos de um minuto | passou |
| 42 | se o e-mail não sai, não fica código pendente e dá para tentar de novo | passou |
| 43 | recuperar a senha pelo código que chega por e-mail | passou |
| 44 | convite: o outro pai entra na mesma família com e-mail e senha próprios | passou |
| 45 | convite: cancelar, vencer e e-mail que falhou ainda dá o link | passou |
| 46 | assistente Raposinha: exige login e valida a mensagem | passou |
| 47 | assistente no modo simples responde com os dados da própria conta | passou |
| 48 | assistente nunca mostra dados de outra família nem de outra criança | passou |
| 49 | assistente cai no modo simples se a IA falhar, e trata sinais de perigo com cuidado | passou |
| 50 | assistente limita 12 mensagens por minuto por pessoa | passou |
| 51 | assistente: sugestões, passo a passo do responsável e respostas que antes erravam o assunto | passou |
| 52 | atrás de proxy, o limite de logins vale por IP de verdade (X-Forwarded-For) | passou |
| 53 | a versão da API do site e a do back-end são a mesma | passou |
| 54 | varrer tira do mapa só o que venceu | passou |
| 55 | Raposinha (modo simples): cada pergunta cai no assunto certo, conforme quem pergunta | passou |
| 56 | trocar a senha avisa o dono por e-mail, pela tela e pela recuperação | passou |
| 57 | pedidos de código: limite por IP, igual para e-mail com ou sem conta | passou |
| 58 | diagnóstico do servidor só abre com a chave de administrador | passou |
| 59 | teto diário da IA: passou do limite, o assistente responde no modo simples | passou |
| 60 | PIN: a espera cresce a cada 5 erros, vale depois de reiniciar e some com um acerto | passou |
| 61 | consentimento dos responsáveis: sem autorização a IA externa e a localização ficam desligadas | passou |
| 62 | o cadastro e o convite exigem o aceite da política de privacidade e guardam quando e qual versão | passou |
| 63 | limite de login por e-mail vale mesmo trocando de IP | passou |
| 64 | forjar o começo de X-Forwarded-For não escapa do limite por IP | passou |
| 65 | a IA só recebe o histórico guardado no servidor, nunca falas inventadas pelo navegador | passou |
| 66 | endereço do site com escape inválido responde 400, não 500 | passou |
| 67 | o link de acesso vence sem uso, cada uso renova e o responsável vê o último uso | passou |
| 68 | chutar links de acesso tem limite por IP | passou |
| 69 | log por requisição: uma linha JSON sem dados pessoais, e o erro 500 devolve um id que está no log | passou |
| 70 | criptografia: ida e volta, e senha errada não abre | passou |
| 71 | sem as variáveis, o backup fica desligado | passou |
| 72 | o banco apagado pela hospedagem volta do GitHub, e só envia cópia quando algo mudou | passou |
| 73 | se não dá para ler a cópia existente, nunca sobrescreve (um banco vazio apagaria a cópia boa) | passou |
| 74 | ensaio de restauração: confere a cópia do GitHub sem tocar no banco do site | passou |
| 75 | identifica assuntos com acentos e sugere perguntas relacionadas | passou |
| 76 | continua a partir da última pergunta explícita do usuário | passou |
| 77 | inicia, atualiza e encerra a localização ao vivo | passou |
| 78 | soma o uso por dia sem duplicar abas ou reenvios | passou |
| 79 | atualiza totais do aparelho e mantém o registro manual separado | passou |
