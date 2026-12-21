# Requisitos

## Requisitos funcionais

| ID | Requisito | Perfil |
| --- | --- | --- |
| RF01 | Cadastrar a família: o responsável cria a conta e já pode cadastrar as crianças; o sistema gera os links de acesso e um código de recuperação. | Responsável |
| RF02 | Entrar com e-mail e senha. | Responsável |
| RF03 | Entrar por link de acesso (crianças e responsáveis sem senha); gerar um link novo invalida o anterior. | Ambos |
| RF04 | Recuperar a senha com o código de recuperação, que vale uma vez. | Responsável |
| RF05 | Proteger a área dos pais com PIN, que tranca depois de 15 minutos sem uso ou quando o responsável pede; quem esquece o PIN prova com a senha da conta. | Responsável |
| RF06 | Editar o perfil: nome, foto ou bichinho no lugar da foto; escolher a voz de leitura. | Ambos |
| RF07 | Gerenciar os membros: adicionar, editar, remover e gerar novo link. | Responsável |
| RF08 | Apagar todos os dados da família, confirmando com a senha. | Responsável |
| RF09 | Criar tarefa para uma criança escolhida, com moedas, prazo, detalhes e emoji (sugerido pelo título). | Responsável |
| RF10 | Repetir uma tarefa em dias da semana. | Responsável |
| RF11 | Montar um grupo de 2 a 15 tarefas, com moedas por tarefa, prazo opcional e repetição opcional. | Responsável |
| RF12 | Pagar as moedas de um grupo somente quando todas as tarefas estiverem aprovadas, uma única vez. | Sistema |
| RF13 | Marcar a missão como feita, com foto opcional. | Criança |
| RF14 | Aprovar ou negar a tarefa (com recado), ou aprovar o grupo de uma vez. | Responsável |
| RF15 | Dar bônus de moedas ao completar 3 e 7 dias seguidos, uma vez por sequência. | Sistema |
| RF16 | Criar e remover recompensas, para uma criança ou para todas. | Responsável |
| RF17 | Resgatar uma recompensa (uma vez por criança), debitando as moedas na hora e sem saldo negativo. | Criança |
| RF18 | Escolher um prêmio como meta e acompanhar o progresso até ele. | Criança |
| RF19 | Marcar o prêmio como entregue. | Responsável |
| RF20 | Consultar o saldo e o extrato de moedas. | Ambos |
| RF21 | Dar ou tirar moedas manualmente, com motivo; tirar é uma punição e gera um aviso 👎 para a criança. | Responsável |
| RF22 | Mostrar nível, estrelas, medalhas e sequência de dias, e uma mascote que muda de aparência por nível. | Criança |
| RF23 | Enviar avisos para uma criança ou para todas, com confirmação "Entendi" e indicação de "visto" para o responsável. | Ambos |
| RF24 | Conversar num chat fechado da família: só texto, sem links, com limite de mensagens, possibilidade de apagar e de pausar a escrita das crianças. | Ambos |
| RF25 | Mostrar o painel do responsável: totais, gráfico da semana da família, uma linha por criança e atividade recente. | Responsável |
| RF26 | Avisar de novidades sem recarregar a página (missão nova, tarefa para aprovar, mensagem, recado). | Ambos |
| RF27 | Ler missões, prêmios e recados em voz alta, de preferência com voz feminina em português, com a mascote falando junto (balança, e mexe a boca e pisca quando há desenhos para isso), e tocar sons curtos que podem ser desligados. | Criança |
| RF28 | Permitir que a criança tenha uma conta em cada casa (pais separados) e troque de casa pelo topo da tela. | Criança |
| RF29 | Oferecer um modo demonstração, com dados de exemplo e botão para reiniciar. | Apresentação |
| RF30 | Permitir instalar o site no celular e abrir mais rápido. | Ambos |

## Requisitos não funcionais

| ID | Categoria | Requisito |
| --- | --- | --- |
| RNF01 | Segurança | Senhas guardadas com scrypt e sal; tokens de sessão e de link guardados só como hash; limite de tentativas no login, na recuperação e no PIN; cada consulta isolada pela família. |
| RNF02 | Privacidade | Guardar o mínimo de dados; foto-prova temporária; chat sem links; exclusão total pelo responsável; sem anúncios, rastreadores ou envio de dados a terceiros. |
| RNF03 | Usabilidade infantil | Botões grandes, desenho nas missões, leitura em voz alta, retorno imediato (confete e sons) e tema próprio para a criança; respeita a preferência do sistema por menos movimento. |
| RNF04 | Responsividade | Funcionar de telas de celular (cerca de 360 px) até o computador. |
| RNF05 | Portabilidade | Rodar com Node 22.13 ou mais novo, sem instalar pacotes, em Windows, Linux e macOS. |
| RNF06 | Manutenibilidade | Migrações numeradas do banco, testes automatizados da API e documentação gerada do próprio código. |
| RNF07 | Desempenho | Consultas com índices; conferência de novidades a cada 20 segundos (4 segundos no chat). O volume de uma família é pequeno; não houve medição formal de carga. |
| RNF08 | Disponibilidade | A "casca" do site abre sem internet (cópia no navegador); os dados exigem conexão. |
| RNF09 | Acessibilidade | Rótulos para leitores de tela, navegação por teclado e leitura em voz alta. Ainda não validada com usuários de leitor de tela. |
| RNF10 | Compatibilidade | Navegadores atuais com módulos ES. Verificado no Chromium. |

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN01 | As moedas são um livro-caixa: o saldo é a soma dos lançamentos, e lançamentos nunca são editados. |
| RN02 | Uma tarefa solta paga as moedas no momento em que é aprovada. |
| RN03 | Uma tarefa de grupo não paga sozinha: o grupo paga a soma de todas quando a última é aprovada, uma única vez. |
| RN04 | Cada criança resgata cada prêmio uma vez; um prêmio para "todas" pode ser resgatado uma vez por criança. |
| RN05 | O saldo nunca fica negativo (vale para resgate e para tirar moedas). |
| RN06 | Tirar moedas é uma punição: o extrato mostra "Punição: motivo" e a criança recebe um aviso que precisa confirmar. |
| RN07 | O bônus de sequência (3 dias: 10 moedas; 7 dias: 30 moedas) é pago uma vez por sequência. |
| RN08 | Uma repetição cria no máximo uma tarefa por dia; a de um dia anterior que ninguém tocou sai da fila. |
| RN09 | A foto-prova existe só enquanto a tarefa espera decisão e é apagada ao aprovar ou negar. |
| RN10 | Gerar um link de acesso novo invalida o anterior; um código de recuperação vale uma vez. |
| RN11 | O chat é só da família: não aceita links, guarda as últimas 500 mensagens e limita 20 por minuto por pessoa. |
| RN12 | Uma tarefa de grupo não pode ser excluída sozinha; exclui-se o grupo inteiro, e um grupo já pago fica como histórico. |
