# TasKids

Tarefas e recompensas para a família. O responsável cria as tarefas, a criança marca como feita, o responsável aprova e as moedas viram prêmios.

Precisa de Node 22.13 ou mais novo. O back-end não tem dependências; o site é feito em React (Vite) e precisa instalar as dele uma vez.

```
npm run instalar   # só na primeira vez: instala as dependências do site (React, Vite)
npm run seed       # opcional: cria uma família de exemplo (maria@exemplo.com / senha12345)
npm run dev        # API em localhost:3000 e site em localhost:5500 (recarrega sozinho ao editar)
npm test           # testes da API e das telas
npm run build      # gera o site pronto em frontend/dist; depois `npm start` entrega tudo na porta 3000
```

## Se o back-end não subir

Rode `npm run dev` e leia o que aparece com `[api]` na frente. Os motivos mais comuns:

- **Node antigo.** Confira com `node --version`: precisa ser 22.13 ou mais novo (baixe a LTS em nodejs.org).
- **Porta 3000 ocupada.** Outra cópia do TasKids continua aberta em outro terminal. Feche-a e rode de novo. Se uma cópia antiga ficar rodando, o site mostra uma faixa vermelha avisando.
- **"Configuração inválida: ...".** Uma variável de ambiente (em `backend/.env`) tem um valor que não serve, como `LOGIN_MAX_FALHAS=abc`. A mensagem diz qual é; corrija e rode de novo.
- **O site avisa que o back-end não respondeu.** Ele não está rodando: veja o terminal.

## O que o sistema faz hoje

**Responsável:** cria tarefas para uma criança (com emoji, que é sugerido pelo título), monta grupos de tarefas (a criança só ganha as moedas quando termina tudo o que está no grupo) e repete tarefas ou grupos em dias da semana; recupera a senha com o código guardado no cadastro; aprova ou devolve com recado, com foto se a criança enviou; cria recompensas para uma criança ou todas; dá ou tira moedas com motivo; vê o extrato e a semana de cada criança; tranca a área dos pais com um PIN; recebe avisos quando chega algo novo.

**Assistente Raposinha:** botão "🦊 Ajuda IA" em todas as telas. Sem configuração ele responde no modo simples (regras, só com os dados da conta, grátis); com `OPENAI_API_KEY` usa a OpenAI. `GET /api/saude` só diz que a API está no ar; o modo do e-mail, do assistente e do banco (onde está e quando nasceu) fica em `GET /api/saude/diagnostico`, que exige `ADMIN_TOKEN`. A IA tem teto diário de chamadas por família e do servidor (`IA_MAX_DIA_FAMILIA`, `IA_MAX_DIA_GERAL`); passou dele, o assistente usa o modo simples. A IA externa e a localização ficam desligadas até um responsável autorizar em Meu perfil (cada decisão é registrada e pode ser revogada). O PIN dos pais trava com espera crescente (15 min, 1 h, 24 h) a cada 5 erros seguidos. Para hospedagem sem disco persistente existe uma cópia criptografada do banco no GitHub (`BACKUP_*`, veja `docs/PUBLICAR.md`).

**Conversa e avisos:** o responsável envia um aviso para uma criança (ou todas) sem moedas no meio, e vê quando ela leu. A conversa da família é um chat fechado, só entre quem está na família, sem links, e o responsável pode deixar as crianças só lendo. Tirar moedas é uma punição: a criança recebe um aviso 👎 com o motivo.

**Criança:** missões com desenho, grupos de missões para ir marcando (as moedas do grupo chegam juntas no fim) e leitura em voz alta (🔊), foto opcional ao terminar (📷), loja com barra de progresso e uma meta de moedas, bônus por dias seguidos, medalhas, extrato e uma raposa que muda a cada nível: as imagens são suas, em `frontend/public/assets/img/raposas/` (enquanto não existirem, aparece um espaço em branco escrito "raposa com coroa colocar aqui"). Os sons são curtos e podem ser desligados no topo. A leitura em voz alta escolhe sozinha a voz feminina mais natural do aparelho (dá para trocar em Meu perfil). Quem mora em duas casas (pais separados) tem uma conta em cada família e troca de casa pelo 🏠 no topo. Pode escolher um bichinho no lugar da foto.

**Para o TCC:** `docs/TESTE-COM-FAMILIAS.md` traz o roteiro de teste com famílias, a folha de registro, o questionário SUS, as carinhas para a criança e modelos de termo de consentimento.

**Para a apresentação:** `npm run demo` liga um painel no login para entrar nas contas de exemplo e reiniciar os dados. O guia para publicar o sistema está em `docs/PUBLICAR.md`. A tela `/pages/privacidade` explica o que é guardado.

Observações: os avisos funcionam com o site aberto (a conferência é a cada 20 segundos; avisos do navegador com a aba em segundo plano precisam ser ativados em Meu perfil). Não há notificação com o app fechado. O site pode ser instalado no celular (menu do navegador > instalar), mas precisa de internet para mostrar os dados.

## Documentação do TCC

A pasta `docs/tcc/` traz a documentação técnica completa: visão geral, requisitos, casos de uso, arquitetura, modelo de dados, fluxos, API, segurança e privacidade, telas e testes, e o arquivo `documentacao-tecnica.docx` com tudo reunido. O dicionário de dados, a tabela de rotas e o resultado dos testes são gerados do próprio sistema: depois de mudar algo, rode `npm run docs` (ele avisa se faltar descrever uma tabela, coluna ou rota nova). Veja `docs/tcc/LEIAME.md`.

## Ao trocar de versão do projeto

As contas, senhas e tarefas ficam só em `backend/data/` (três arquivos: `taskids.db`, `-wal` e `-shm`), e o zip não leva esses arquivos. Se você extrair uma versão nova em outra pasta, o sistema começa vazio. Para manter tudo, copie a pasta `backend/data/` inteira da pasta antiga para a nova, com o back-end parado. Pasta sincronizada (OneDrive, por exemplo) pode travar esses arquivos: o ideal é rodar o projeto fora dela.

## Como cada pessoa entra

O responsável que cria a conta usa e-mail e senha. Crianças e outros responsáveis entram por um link de acesso, que aparece uma vez ao cadastrar ou em **Família**. O endereço do link usa o lugar de onde o site foi aberto, então não precisa configurar nada. Gerar um link novo derruba o anterior. O link também vence depois de 90 dias sem uso (`ACESSO_DIAS`); cada uso renova o prazo, então quem usa o app não percebe. Quem ficou mais tempo parado pede um link novo ao responsável.

Cada aba do navegador guarda o próprio login, então dá para testar responsável e criança ao mesmo tempo em abas diferentes. Uma aba nova abre com o último login feito.

Todo mundo edita a própria foto e o próprio nome em **Meu perfil** (clique no seu nome no topo). O responsável também muda ali o nome da família e a senha.

## Área da criança

A criança vê um tema próprio (`body.crianca` no CSS): botões grandes, moedas 🪙, a raposa falando com dicas, barra de missões do dia, barra de progresso em cada prêmio da loja e medalhas. Quando o responsável aprova uma tarefa, a criança vê uma chuva de emojis na próxima vez que abre o site; o mesmo vale para uma conquista nova. A festa não aparece para quem pede menos movimento no sistema. Cada recompensa é resgatada uma vez por criança: quem resgata deixa de vê-la na loja. O responsável escolhe "Para quem" é a recompensa (uma criança ou todas, e em "todas" cada uma resgata uma vez), e a tarefa também vai para uma criança só, escolhida no formulário. Nos textos o que aparece é "moedas", mas na API e no banco o campo continua `pontos`.

## Estrutura

```
backend/src/    API em Node + SQLite. Um arquivo por assunto em modules/
frontend/       React + Vite. Uma tela por arquivo em src/pages/, componentes em src/components/, um só CSS (src/estilo.css)
docs/tcc/gerados/api.md   rotas (gerado por `npm run docs`)
```

- O banco fica em `backend/data/`. Para mudar o esquema, acrescente um item em `MIGRACOES` (`backend/src/db.js`) e nunca edite os antigos.
- Para criar uma tela, copie um arquivo de `frontend/src/pages/`, registre a rota em `frontend/src/App.jsx` e acrescente o item em `MENUS` (`frontend/src/components/Topo.jsx`).
- Quando alguém toca no botão de voz, a raposa balança no ritmo da fala; com os desenhos extras `-boca.png` e `-piscando.png` (veja `frontend/public/assets/img/raposas/LEIAME.txt`) ela mexe a boca e pisca. As imagens da marca ficam em `frontend/public/assets/img/`: `logo.png` (topo e telas de entrada), `raposa.png` (mascote das falas e janelas), `icone.png` e `icone-apple.png` (ícone da aba). Para usar outra logo, salve com o mesmo nome (fundo transparente). Se `logo.png` ou `raposa.png` sumirem, entra o emoji 🦊.
- Foto de perfil: é salva na hora em que a pessoa escolhe ou remove, sem botão Salvar. Fica no banco (cerca de 5 KB) e vale em qualquer aparelho.
- As cores estão nas variáveis do começo de `frontend/src/estilo.css`.

## Assistente de IA (Raposinha)

O TasKids inclui um assistente educativo flutuante nas áreas autenticadas, para crianças e responsáveis. Ele explica como usar missões, moedas, loja, progresso, avisos e funções do aplicativo. O assistente não altera dados nem aprova tarefas; essas ações continuam sob controle do responsável.

Para ativar, configure `OPENAI_API_KEY` no ambiente do **back-end** (nunca no frontend) e, opcionalmente, `OPENAI_MODEL` (padrão `gpt-4.1-mini`). Sem a chave, o restante do sistema funciona normalmente e o assistente informa que ainda não foi configurado. A conversa é enviada à API da OpenAI pelo servidor; não é armazenada no banco do TasKids. Antes de publicar para crianças, configure limites de uso e revise a política de privacidade e os requisitos legais aplicáveis.

## Saudação da Raposinha

No modo simples, ao receber um cumprimento curto, a Raposinha se apresenta e sugere assuntos conforme o perfil de criança ou responsável. A saudação inclui o nome quando disponível e acompanha cumprimentos como bom dia, boa tarde e boa noite. O modo simples também oferece incentivo quando a criança pede ajuda para se animar. A lógica fica em `backend/src/raposinha/modo-simples.js`.

## Configuração

A API lê variáveis de ambiente (veja `backend/.env.example`): `PORT`, `DB_PATH`, `FRONTEND_URL`, `CORS_ORIGINS`, `SESSAO_DIAS`, `ACESSO_DIAS`, `FUSO_MINUTOS`, `LOGIN_MAX_FALHAS`, `TRUST_PROXY`, `LOG_REQUISICOES`. A lista completa, com a explicação de cada uma, está em `backend/.env.example` (um teste confere que nenhuma variável do `config.js` fica de fora). Em desenvolvimento o Vite repassa `/api` para a porta 3000; em produção o site e a API saem do mesmo endereço, então não há nada para configurar (`API_URL` está em `frontend/src/lib/base.js`).

## Antes de publicar

- Sirva tudo por HTTPS e ajuste `FRONTEND_URL` e `CORS_ORIGINS` para o endereço real do site.
- Faça backup de `backend/data/` (o SQLite usa três arquivos: `.db`, `-wal` e `-shm`).
- O bloqueio de tentativas de login fica na memória e vale para um único processo.
- As fotos de perfil ficam dentro do banco (cerca de 5 KB cada). Para muitas famílias, vale movê-las para um armazenamento de arquivos.


## Configurar a Raposinha (OpenAI)

1. Copie `backend/.env.example` para `backend/.env`.
2. Abra `backend/.env` e preencha `OPENAI_API_KEY` com sua chave da API da OpenAI.
3. Mantenha `OPENAI_MODEL=gpt-4.1-mini` ou escolha outro modelo disponível na sua conta.
4. Inicie o projeto normalmente com `npm run dev` ou `npm start` na raiz. O backend carrega `backend/.env` automaticamente.

A chave é usada somente pelo backend. Não a coloque em arquivos do frontend nem envie o arquivo `.env` para repositórios públicos. O uso da API pode gerar custos.

## Integração de tempo do aparelho

O aplicativo complementar Android sincroniza os totais diários com o painel dos responsáveis. O iOS inclui um relatório local e registro manual no painel. Consulte [a instalação e as limitações](docs/tempo-aparelho.md).

## Localização ao vivo

Crianças e responsáveis podem compartilhar a posição pelo site (ou pelos aplicativos móveis, que continuam com a tela apagada) e acompanhar um mapa em tempo real. Consulte [funcionamento e instalação](docs/localizacao.md).


## Testes das saudações

Na raiz do projeto, execute `node --test backend/tests/raposinha-saudacoes.test.js` para verificar as saudações, os convites e o incentivo no modo simples.

O incentivo infantil considera missões para fazer, refazer ou aguardando aprovação. Verifique esses casos com `node --test backend/tests/raposinha-incentivo.test.js`.

A Raposinha informa o percentual de progresso da meta infantil. Para testar, execute `node --test backend/tests/raposinha-meta.test.js`.

As perguntas sugeridas à criança priorizam missões, aprovações e metas disponíveis. Execute `node --test backend/tests/raposinha-sugestoes.test.js` para verificar.

## Perguntas funcionais da Raposinha

As respostas distinguem metas, saldos, missões e aprovações. Na loja, o próximo prêmio sugerido é o de menor custo acima do saldo atual. Execute `node --test backend/tests/raposinha-*.test.js` para verificar os testes adicionados.

A pergunta “O que faço primeiro?” sugere uma missão disponível considerando os prazos presentes no contexto. Teste com `node --test backend/tests/raposinha-prioridade.test.js`.
