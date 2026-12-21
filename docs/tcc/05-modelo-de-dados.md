# Modelo de dados

O banco relacional tem 11 tabelas. O diagrama abaixo mostra as tabelas, as chaves e os campos principais. Para não poluir o desenho, ficaram de fora duas ligações que quase toda tabela tem: `familia_id` (que isola os dados de cada família) e `criada_por` (quem criou o registro). As duas aparecem no dicionário de dados.

![Modelo entidade-relacionamento](img/modelo-er.png){width=100%}

## Pontos importantes do modelo

- **Isolamento:** `usuarios` pertence a uma `familia`, e as demais tabelas carregam o `familia_id`. Toda consulta filtra por ele.
- **Livro-caixa:** `lancamentos` guarda cada movimento de moedas (positivo ganha, negativo gasta ou perde). O saldo não é uma coluna: é a soma dos lançamentos.
- **Tarefas e grupos:** `tarefas.grupo_id` liga a tarefa ao grupo. `grupos.pago_em` impede que as moedas de um grupo sejam pagas duas vezes.
- **Repetições:** `repeticoes` e os grupos com `dias` preenchido são modelos; as tarefas e os grupos do dia são criados a partir deles. Índices únicos impedem criar duas vezes o mesmo item no mesmo dia.
- **Prêmios:** `recompensas.crianca_id` vazio significa "para todas"; `resgates` guarda uma cópia do nome e do preço na hora do resgate, para o histórico não mudar se o prêmio for editado.
- **Mensagens:** uma tabela só guarda o chat, os avisos e as punições (campo `tipo`). `leituras` registra até onde cada pessoa leu o chat.
- **Remoção em cascata:** apagar uma família ou uma pessoa apaga junto o que depende dela (tarefas, moedas, mensagens, sessões).
