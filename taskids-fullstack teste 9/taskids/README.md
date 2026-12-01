# TasKids

Tarefas e recompensas para a família. O responsável cria as tarefas, a criança marca como feita, o responsável aprova e as moedas viram prêmios.

Precisa de Node 22.13 ou mais novo. Não tem dependências, então não há `npm install`.

```
npm run seed   # opcional: cria uma família de exemplo (maria@exemplo.com / senha12345)
npm run dev    # API em localhost:3000 e site em localhost:5500
npm test
```

## Se o back-end não subir

Rode `npm run dev` e leia o que aparece com `[api]` na frente. Os motivos mais comuns:

- **Node antigo.** Confira com `node --version`: precisa ser 22.13 ou mais novo (baixe a LTS em nodejs.org).
- **Porta 3000 ocupada.** Outra cópia do TasKids continua aberta em outro terminal. Feche-a e rode de novo. Se uma cópia antiga ficar rodando, o site mostra uma faixa vermelha avisando.
- **O site avisa que o back-end não respondeu.** Ele não está rodando: veja o terminal.

## O que o sistema faz hoje

**Responsável:** cria tarefas para uma criança (com emoji, que é sugerido pelo título), monta grupos de tarefas (a criança só ganha as moedas quando termina tudo o que está no grupo) e repete tarefas ou grupos em dias da semana; recupera a senha com o código guardado no cadastro; aprova ou devolve com recado, com foto se a criança enviou; cria recompensas para uma criança ou todas; dá ou tira moedas com motivo; vê o extrato e a semana de cada criança; tranca a área dos pais com um PIN; recebe avisos quando chega algo novo.

**Conversa e avisos:** o responsável envia um aviso para uma criança (ou todas) sem moedas no meio, e vê quando ela leu. A conversa da família é um chat fechado, só entre quem está na família, sem links, e o responsável pode deixar as crianças só lendo. Tirar moedas é uma punição: a criança recebe um aviso 👎 com o motivo.

**Criança:** missões com desenho, grupos de missões para ir marcando (as moedas do grupo chegam juntas no fim) e leitura em voz alta (🔊), foto opcional ao terminar (📷), loja com barra de progresso e uma meta de moedas, bônus por dias seguidos, medalhas, extrato e uma raposa que muda a cada nível: as imagens são suas, em `frontend/assets/img/raposas/` (enquanto não existirem, aparece um espaço em branco escrito "raposa com coroa colocar aqui"). Os sons são curtos e podem ser desligados no topo. A leitura em voz alta escolhe sozinha a voz feminina mais natural do aparelho (dá para trocar em Meu perfil). Quem mora em duas casas (pais separados) tem uma conta em cada família e troca de casa pelo 🏠 no topo. Pode escolher um bichinho no lugar da foto.

**Para o TCC:** `docs/TESTE-COM-FAMILIAS.md` traz o roteiro de teste com famílias, a folha de registro, o questionário SUS, as carinhas para a criança e modelos de termo de consentimento.

**Para a apresentação:** `npm run demo` liga um painel no login para entrar nas contas de exemplo e reiniciar os dados. O guia para publicar o sistema está em `docs/PUBLICAR.md`. A página `pages/privacidade/` explica o que é guardado.

Observações: os avisos funcionam com o site aberto (a conferência é a cada 20 segundos; avisos do navegador com a aba em segundo plano precisam ser ativados em Meu perfil). Não há notificação com o app fechado. O site pode ser instalado no celular (menu do navegador > instalar), mas precisa de internet para mostrar os dados.

## Ao trocar de versão do projeto

As contas, senhas e tarefas ficam só em `backend/data/` (três arquivos: `taskids.db`, `-wal` e `-shm`), e o zip não leva esses arquivos. Se você extrair uma versão nova em outra pasta, o sistema começa vazio. Para manter tudo, copie a pasta `backend/data/` inteira da pasta antiga para a nova, com o back-end parado. Pasta sincronizada (OneDrive, por exemplo) pode travar esses arquivos: o ideal é rodar o projeto fora dela.

## Como cada pessoa entra

O responsável que cria a conta usa e-mail e senha. Crianças e outros responsáveis entram por um link de acesso, que aparece uma vez ao cadastrar ou em **Família**. O endereço do link usa o lugar de onde o site foi aberto (Live Server, subpasta etc.), então não precisa configurar nada. Gerar um link novo derruba o anterior.

Cada aba do navegador guarda o próprio login, então dá para testar responsável e criança ao mesmo tempo em abas diferentes. Uma aba nova abre com o último login feito.

Todo mundo edita a própria foto e o próprio nome em **Meu perfil** (clique no seu nome no topo). O responsável também muda ali o nome da família e a senha.

## Área da criança

A criança vê um tema próprio (`body.crianca` no CSS): botões grandes, moedas 🪙, a raposa falando com dicas, barra de missões do dia, barra de progresso em cada prêmio da loja e medalhas. Quando o responsável aprova uma tarefa, a criança vê uma chuva de emojis na próxima vez que abre o site; o mesmo vale para uma conquista nova. A festa não aparece para quem pede menos movimento no sistema. Cada recompensa é resgatada uma vez por criança: quem resgata deixa de vê-la na loja. O responsável escolhe "Para quem" é a recompensa (uma criança ou todas, e em "todas" cada uma resgata uma vez), e a tarefa também vai para uma criança só, escolhida no formulário. Nos textos o que aparece é "moedas", mas na API e no banco o campo continua `pontos`.

## Estrutura

```
backend/src/    API em Node + SQLite. Um arquivo por assunto em modules/
frontend/       HTML, CSS e JS puros. Uma pasta por tela em pages/, um só CSS em assets/
docs/API.md     rotas
```

- O banco fica em `backend/data/`. Para mudar o esquema, acrescente um item em `MIGRACOES` (`backend/src/db.js`) e nunca edite os antigos.
- Para criar uma tela, copie uma pasta de `frontend/pages/` e acrescente o item em `MENUS` (`frontend/assets/js/layout.js`).
- As imagens da marca ficam em `frontend/assets/img/`: `logo.png` (topo e telas de entrada), `raposa.png` (mascote das falas e janelas), `icone.png` e `icone-apple.png` (ícone da aba). Para usar outra logo, salve com o mesmo nome (fundo transparente). Se `logo.png` ou `raposa.png` sumirem, entra o emoji 🦊.
- Foto de perfil: é salva na hora em que a pessoa escolhe ou remove, sem botão Salvar. Fica no banco (cerca de 5 KB) e vale em qualquer aparelho.
- As cores estão nas variáveis do começo de `frontend/assets/estilo.css`.

## Configuração

A API lê variáveis de ambiente (veja `backend/.env.example`): `PORT`, `DB_PATH`, `FRONTEND_URL`, `CORS_ORIGINS`, `SESSAO_DIAS`, `FUSO_MINUTOS`, `LOGIN_MAX_FALHAS`. O site descobre a API pela constante `API_URL` no começo de `frontend/assets/js/base.js`.

## Antes de publicar

- Sirva tudo por HTTPS e ajuste `FRONTEND_URL` e `CORS_ORIGINS` para o endereço real do site.
- Faça backup de `backend/data/` (o SQLite usa três arquivos: `.db`, `-wal` e `-shm`).
- O bloqueio de tentativas de login fica na memória e vale para um único processo.
- As fotos de perfil ficam dentro do banco (cerca de 5 KB cada). Para muitas famílias, vale movê-las para um armazenamento de arquivos.
