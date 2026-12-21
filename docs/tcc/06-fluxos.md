# Fluxos principais

## Ciclo de vida de uma tarefa

![Estados de uma tarefa](img/estados-da-tarefa.png){width=100%}

## Quando as moedas são pagas

| Situação | Quando paga | Quanto |
| --- | --- | --- |
| Tarefa solta | Ao ser aprovada | As moedas da tarefa |
| Tarefa de grupo | Nunca sozinha | O grupo paga a soma quando a última tarefa dele é aprovada |
| Sequência de 3 ou 7 dias | Quando a sequência chega ao marco (uma vez por sequência) | 10 ou 30 moedas |
| Dar moedas (responsável) | Na hora | O valor escolhido |
| Tirar moedas (punição) | Na hora, se houver saldo | O valor escolhido, com aviso 👎 |
| Resgate de prêmio | Na hora | O preço do prêmio, debitado |

## Aprovação de um grupo

A aprovação de um grupo é o caso mais completo: aprova várias tarefas, fecha o grupo, paga a soma, confere o bônus de sequência e a criança é avisada.

![Aprovação de um grupo de tarefas](img/seq-aprovar-grupo.png){width=100%}

## Acesso por link

Crianças (e responsáveis sem senha) entram por um link com um código secreto. O sistema guarda só o hash desse código.

![Acesso por link](img/seq-acesso-por-link.png){width=100%}

## Recuperação de senha

![Recuperação de senha com o código de recuperação](img/seq-recuperar-senha.png){width=100%}

## PIN da área dos pais

![Como o PIN tranca e destranca a área dos pais](img/seq-pin.png){width=100%}
