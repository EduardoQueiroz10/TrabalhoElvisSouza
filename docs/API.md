# API

Base `http://localhost:3000/api`, tudo em JSON. As rotas protegidas pedem `Authorization: Bearer <token>`, que vem do login, do cadastro ou do acesso por link.

Erros vêm como `{ "erro": "mensagem" }`: 400 dado inválido, 401 sem sessão, 403 sem permissão, 404 não existe (ou é de outra família), 409 regra de negócio, 429 muitas tentativas de login.

`[R]` só responsável, `[C]` só criança, sem marca qualquer pessoa logada.

```
POST   /auth/cadastro                {responsavel:{nome,email,senha}, membros:[{nome,idade,adm}], familia?, aceitePrivacidade:true}: valida, manda um código de 6 números por e-mail e devolve {verificacao:true, email, validadeMinutos}; a conta ainda não existe (409 se o e-mail já tem conta; 429 se pediu de novo em menos de 1 minuto)
POST   /auth/cadastro/confirmar      {email,codigo} -> 201 {token, usuario, familia, codigoRecuperacao, membros:[{membro,link}]}: cria a conta (o código vale 10 minutos e some depois de 5 erros)
                                     -> sessão + link de cada membro (os links só aparecem aqui)
POST   /auth/login                   {email,senha} -> {token, usuario, familia}
POST   /auth/acesso                  {token} -> {token, usuario, familia}   (token do link de acesso)
POST   /auth/logout
GET    /auth/me                      -> {usuario, familia}
PATCH  /auth/me                      {nome?, foto?} -> {usuario, familia}
                                     foto: data URL "data:image/jpeg;base64,..." (até 60 mil caracteres), null remove
POST   /auth/senha                   {atual,nova}   (quem entra por link não tem senha)

GET    /familia                      [R] -> {familia, membros:[{id,nome,idade,papel,email,foto,saldo}]}
PATCH  /familia                      [R] {nome}
POST   /familia/membros              [R] {nome,idade,adm?} -> {membro, link}
PATCH  /familia/membros/:id          [R] {nome?,idade?}
DELETE /familia/membros/:id          [R] apaga também tarefas e moedas da pessoa (não vale para si mesmo)
POST   /familia/membros/:id/link     [R] -> {link}   o anterior e as sessões dele deixam de valer

GET    /tarefas                      ?status=pendente,aguardando&criancaId=  (criança só vê as suas)
POST   /tarefas                      [R] {criancaId,titulo,pontos,descricao?,prazo?}
PATCH  /tarefas/:id                  [R] só antes de ser enviada
DELETE /tarefas/:id                  [R] tarefa aprovada não pode ser excluída
POST   /tarefas/:id/concluir         [C] vai para "aguardando"
POST   /tarefas/:id/aprovar          [R] credita as moedas, uma única vez
POST   /tarefas/:id/negar            [R] {nota?} volta para a criança refazer

GET    /recompensas                  criança: só o que é para ela e que ainda não resgatou; responsável: o que ainda está na loja, com `disponivelPara` (nomes)
POST   /recompensas                  [R] {titulo,custo,categoria?,emoji?,criancaId?} sem criancaId = todas as crianças
PATCH  /recompensas/:id              [R]
DELETE /recompensas/:id              [R] só tira da loja, o histórico fica
POST   /recompensas/:id/resgatar     [C] debita na hora -> {resgate, saldo}; cada criança resgata uma vez (409 se repetir)
GET    /resgates                     ?status=solicitado|entregue
POST   /resgates/:id/entregar        [R]

GET    /resumo                       pendências do responsável ou saldo e nível da criança
GET    /progresso                    criança: o próprio. Responsável: ?criancaId=
GET    /painel                       [R] totais, semana, atividades, em andamento, próximas
GET    /saude                         -> {ok, versao, demo?}  (público, sem detalhes da configuração)
POST   /localizacao/iniciar           qualquer membro; criança exige autorização da família (403) -> {sessao, expira}
POST   /localizacao/ponto             {sessao, latitude, longitude, precisao} (409 se a sessão terminou)
POST   /localizacao/parar             {sessao}
POST   /localizacao/encerrar/:id      [R] encerra o compartilhamento de uma criança
GET    /localizacao                   -> {pessoas:[{id,nome,papel,eu,estado,expira,latitude,longitude,precisao,atualizado}]} (responsável vê todos; criança vê a si e os responsáveis que compartilham)
GET    /localizacao/ao-vivo           fluxo SSE (event: posicoes, mesmo formato); renovado a cada 5 min
GET    /consentimentos                -> {ia:{ativo,em,versao}, localizacao:{ativo,em,versao}}
POST   /consentimentos/:finalidade    {concedido, ciente} -> mesmo formato (só responsável; finalidade = ia | localizacao; para autorizar, ciente:true)
GET    /saude/diagnostico             -> {ok, versao, email:'brevo'|'simulado', assistente:'openai'|'simples', ia:{chamadasHoje,maxDiaGeral,maxDiaFamilia}, banco:{caminho,criadoEm,inicios}, backup:boolean}  (exige ADMIN_TOKEN: Authorization: Bearer)
```

Status das tarefas: `pendente`, `aguardando`, `aprovada`, `negada`. As moedas são um livro-caixa: o saldo é a soma dos lançamentos e o XP, a soma dos positivos (gastar não faz perder nível).


## Novidades da versão 3

`[R]` só responsável, `[C]` só criança. Quem tem PIN recebe **423** nas rotas `[R]` quando a área dos pais está trancada.

```
GET    /repeticoes                   [R] tarefas que se repetem
POST   /repeticoes                   [R] {titulo,pontos,criancaId,dias:[0..6],emoji?,descricao?}; cria a de hoje se for um dos dias
DELETE /repeticoes/:id               [R] para de repetir (e tira a de hoje, se ninguém começou)
GET    /tarefas/:id/prova            [R] foto-prova (existe só até a tarefa ser aprovada ou negada)
POST   /tarefas/:id/concluir         [C] aceita {prova?}: JPEG em data URL
POST   /tarefas/:id/aprovar          [R] devolve também {bonus: {dias,moedas}|null} (3 dias seguidos = +10, 7 = +30)
POST   /familia/membros/:id/ajuste   [R] {pontos (-1000..1000, sem 0), motivo}; não deixa o saldo ficar negativo
DELETE /familia                      [R] {senha}: apaga a família inteira
GET    /extrato                      [R: ?criancaId=] [C: o próprio] últimos 100 movimentos
PATCH  /meta                         [C] {recompensaId|null}: prêmio escolhido como meta
POST   /auth/pin                     [R] {pin, atual?}: define ou troca (4 a 6 números)
POST   /auth/pin/validar             {pin}: destrava por 15 minutos de uso (403 se errado, 429 depois de 5 erros)
POST   /auth/pin/bloquear            tranca já
POST   /auth/pin/remover             [R] {pin}
POST   /demo/reiniciar               só com DEMO=1: apaga tudo e recria a família de exemplo
```

Campos novos: tarefas têm `emoji`, `repete` e `temProva`; usuários têm `avatar` (um bichinho da lista) e `temPin`;
`GET /resumo` da criança traz `meta`, `nivel` e `missoesAbertas`, e o do responsável traz `travado`;
`GET /painel` traz `criancas` (uma linha por criança, com a semana de cada uma).

## Chat, avisos e punição

```
GET    /chat[?depois=ID]             mensagens da família (até 100, mais antigas primeiro) + autores + config.criancasEscrevem
POST   /chat                         {texto 1 a 500}; 400 com link, 403 se a criança está só lendo, 429 se passar de 20 por minuto
POST   /chat/lido                    marca a conversa como lida (zera chatNovas)
DELETE /chat/:id                     o autor apaga a própria; o responsável apaga qualquer uma
PATCH  /chat/config                  [R] {criancasEscrevem: true|false}
POST   /avisos                       [R] {texto 1 a 300, criancaId?}; sem criancaId, cada criança recebe o seu
GET    /avisos                       criança: os dela (aviso e punição); responsável: os enviados, com lidaEm
POST   /avisos/:id/lido              [C] "Entendi"
```

O chat guarda só as últimas 500 mensagens por família. `POST /familia/membros/:id/ajuste` com moedas negativas é uma **punição**: o extrato diz `Punição: motivo` e a criança recebe um aviso `tipo: "punicao"` com `pontos` e o motivo. `GET /resumo` traz `chatNovas` (os dois papéis) e `avisosNovos` (criança).

## Recuperação de senha e grupos de tarefas

```
POST   /auth/cadastro                devolve também {codigoRecuperacao}: aparece só nessa resposta (no banco fica o hash)
GET    /ia/sugestoes                  -> {sugestoes:[texto]}: perguntas prontas para a abertura da conversa
POST   /ia/chat                       {mensagem, historico?} -> {resposta, modo, sugestoes}: assistente Raposinha (modo 'ia' com OPENAI_API_KEY, 'simples' sem ela); limite de 12 por minuto por pessoa; usa só os dados da própria conta
POST   /familia/convites              [R] {email}: convida outro responsável (o outro pai ou mãe) para a mesma família; manda o link por e-mail e devolve {convite, link, emailEnviado, validadeDias} (409 se o e-mail já tem conta)
GET    /familia/convites              [R] -> {convites:[{id,email,criadoEm,expiraEm}]} (só os pendentes)
DELETE /familia/convites/:id          [R] cancela um convite pendente
POST   /auth/convite/ver              {token} -> {familia, email, convidadoPor} (404 se não existe, venceu ou foi cancelado)
POST   /auth/convite/aceitar          {token,nome,senha,aceitePrivacidade:true} -> 201 {token, usuario, familia, codigoRecuperacao}: cria o responsável com o e-mail do convite; cada convite vale uma vez
POST   /auth/recuperar/pedir         {email}: manda um código de 6 números por e-mail; a resposta é sempre {ok:true} (não revela quem tem conta)
POST   /auth/recuperar               {email,codigo,nova}: o código pode ser o de 6 números do e-mail ou o código de recuperação guardado; troca a senha, encerra as sessões e devolve um {codigoRecuperacao} novo (cada código vale uma vez; 400 se errado, 429 depois de várias tentativas)
POST   /auth/recuperacao/novo        [R] {senha}: gera outro código e cancela o anterior
POST   /grupos                       [R] {titulo,criancaId,itens:[{titulo,pontos,emoji?}] (2 a 15),emoji?,prazo?,dias?}; com dias, o grupo se repete
GET    /grupos/modelos               [R] grupos que se repetem
POST   /grupos/:id/aprovar           [R] aprova de uma vez as tarefas do grupo que estão esperando -> {aprovadas, bonus, grupo}
DELETE /grupos/:id                   [R] exclui o grupo e as tarefas dele (409 se já foi pago); em modelo, para de repetir
```

**Grupos:** cada tarefa de um grupo tem as próprias moedas, mas nenhuma paga sozinha. Quando a última tarefa do grupo é aprovada, o sistema credita a soma de uma vez (um lançamento só, nunca duas vezes) e o grupo passa a `pago`. As tarefas vêm com `grupo: {id,titulo,emoji,pago,repete}`. Tarefa de grupo não pode ser excluída sozinha (409): exclui-se o grupo.
`POST /tarefas/:id/aprovar` devolve também `grupo: {titulo,moedas}` quando acabou de fechar um grupo. `GET /painel` traz `ganhas` por criança (moedas dos últimos 7 dias, vindas do extrato).

`POST /auth/pin` e `POST /auth/pin/remover` aceitam a senha da conta no lugar do PIN atual (para quem esqueceu o PIN). Já `POST /auth/pin/validar`, que destrava a área, aceita só o PIN.
