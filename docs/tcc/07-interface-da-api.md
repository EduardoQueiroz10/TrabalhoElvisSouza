# Interface da API

## Convenções

- **Base:** `/api`. Os dados vão e voltam em JSON.
- **Autenticação:** o token da sessão vai no cabeçalho `Authorization: Bearer <token>`. Só as rotas de entrada, cadastro, recuperação e demonstração são públicas.
- **Erros:** o corpo é `{ "erro": "mensagem em português" }`.
- **Versão:** a API informa a versão em `GET /api/saude`. A tela confere e avisa se o servidor for de uma versão antiga.

| Código | Quando acontece |
| --- | --- |
| 200 / 201 / 204 | Deu certo (204: sem conteúdo) |
| 400 | Dado inválido ou código incorreto (por exemplo, senha curta, link no chat, grupo com uma tarefa só, código de recuperação errado) |
| 401 | Sem sessão válida, ou e-mail e senha incorretos no login |
| 403 | Sem permissão para o perfil, ou PIN incorreto |
| 404 | Não existe, ou existe em outra família (a API não diz qual) |
| 409 | Conflito com uma regra de negócio (prêmio já resgatado, saldo insuficiente, grupo já pago) |
| 423 | Área dos pais trancada: é preciso digitar o PIN |
| 429 | Muitas tentativas ou mensagens seguidas |
