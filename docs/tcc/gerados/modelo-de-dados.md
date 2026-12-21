<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->

## Dicionário de dados

O banco tem 19 tabelas e 150 colunas, na versão 17 do esquema (cada mudança é uma migração numerada, aplicada em ordem quando o banco é aberto). Datas e horas ficam em texto no formato ISO 8601 (UTC).

### Tabela `codigos_email`

Códigos de 6 números enviados por e-mail (confirmar o cadastro e recuperar a senha). Só o hash é guardado e o código vence em 10 minutos.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `email` | TEXT (chave) | sim | E-mail que recebeu o código. |
| `finalidade` | TEXT (chave) | sim | cadastro ou recuperar. |
| `codigo_hash` | TEXT | sim | Hash do código (o código em si nunca é guardado). |
| `dados` | TEXT | não | Cadastro: o que a pessoa preencheu; a conta só nasce depois de confirmar o e-mail. |
| `tentativas` | INTEGER | sim | Erros de digitação; com 5 o código é apagado. |
| `criado_em` | TEXT | sim | Quando o código foi enviado (limita novo pedido em menos de 1 minuto). |
| `expira_em` | TEXT | sim | Quando o código deixa de valer. |

### Tabela `consentimentos`

Histórico das autorizações dos responsáveis para a IA externa e a localização: quem decidiu, quando e qual versão do texto. A última linha de cada recurso vale; sem linha, não há autorização.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família que decidiu. |
| `finalidade` | TEXT | sim | "ia" ou "localizacao". |
| `concedido` | INTEGER | sim | 1 = autorizou, 0 = revogou. |
| `usuario_id` | INTEGER | não | Responsável que decidiu. |
| `versao` | TEXT | sim | Versão do texto que a pessoa leu ao decidir. |
| `criado_em` | TEXT | sim | Data e hora da decisão. |

Chaves estrangeiras: `usuario_id` → `usuarios.id` (vira vazio); `familia_id` → `familias.id` (apaga junto).

### Tabela `convites`

Convites para outro responsável (o outro pai ou mãe) entrar na mesma família com e-mail e senha próprios. Só o hash do link é guardado; vale 7 dias e uma vez.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família para a qual a pessoa foi convidada. |
| `email` | TEXT | sim | E-mail convidado (vira o e-mail da conta). |
| `token_hash` | TEXT | sim | Hash do link do convite. |
| `convidado_por` | INTEGER | não | Responsável que convidou. |
| `criado_em` | TEXT | sim | Quando o convite foi criado. |
| `expira_em` | TEXT | sim | Quando o convite deixa de valer. |

Chaves estrangeiras: `convidado_por` → `usuarios.id` (vira vazio); `familia_id` → `familias.id` (apaga junto).

### Tabela `familias`

Cada família é um grupo isolado: nada é compartilhado entre famílias.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `nome` | TEXT | sim | Nome da família, que a criança vê (ex.: "Casa da mãe"). |
| `criada_em` | TEXT | sim | Data e hora da criação. |
| `chat_criancas` | INTEGER | sim | 1 se as crianças podem escrever no chat; 0 se só leem. |

### Tabela `grupos`

Grupos de tarefas: as moedas só são pagas quando todas as tarefas do grupo estão aprovadas. Também guarda os modelos de grupo que se repetem.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `crianca_id` | INTEGER | sim | Criança do grupo. |
| `titulo` | TEXT | sim | Nome do grupo. |
| `emoji` | TEXT | não | Desenho do grupo. |
| `itens` | TEXT | não | Nos modelos que se repetem: as tarefas do grupo em JSON. |
| `dias` | TEXT | não | Dias da semana em que o modelo se repete (0 = domingo); vazio = grupo de uma vez só. |
| `modelo_id` | INTEGER | não | Modelo que criou este grupo do dia. |
| `prazo` | TEXT | não | Data do grupo (grupo do dia ou prazo escolhido). |
| `ativa` | INTEGER | sim | 0 quando o modelo parou de repetir. |
| `pago_em` | TEXT | não | Quando as moedas foram creditadas (nunca duas vezes). |
| `criada_por` | INTEGER | não | Quem criou. |
| `criada_em` | TEXT | sim | Criação. |

Chaves estrangeiras: `criada_por` → `usuarios.id` (vira vazio); `crianca_id` → `usuarios.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `lancamentos`

Livro-caixa das moedas: o saldo de uma criança é a soma dos lançamentos dela. As moedas nunca são editadas, só lançadas.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `usuario_id` | INTEGER | sim | Criança dona das moedas. |
| `pontos` | INTEGER | sim | Positivo ganha, negativo gasta ou perde. |
| `tipo` | TEXT | sim | "tarefa", "resgate" ou "ajuste". |
| `descricao` | TEXT | sim | Texto que aparece no extrato. |
| `criado_em` | TEXT | sim | Data e hora. |

Chaves estrangeiras: `usuario_id` → `usuarios.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `leituras`

Até onde cada pessoa já leu o chat (para contar as mensagens novas).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `usuario_id` | INTEGER (chave) | sim | Pessoa. |
| `ate_id` | INTEGER | sim | Última mensagem do chat que a pessoa já viu. |

Chaves estrangeiras: `usuario_id` → `usuarios.id` (apaga junto).

### Tabela `localizacao_ao_vivo`



| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `usuario_id` | INTEGER (chave) | sim |  |
| `sessao` | TEXT | sim |  |
| `expira_ms` | INTEGER | sim |  |
| `latitude` | REAL | não |  |
| `longitude` | REAL | não |  |
| `precisao` | REAL | não |  |
| `atualizado_ms` | INTEGER | não |  |

Chaves estrangeiras: `usuario_id` → `usuarios.id` (apaga junto).

### Tabela `mensagens`

Mensagens do chat da família, avisos do responsável para a criança e avisos de punição (moedas tiradas).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `autor_id` | INTEGER | sim | Quem escreveu. |
| `tipo` | TEXT | sim | "chat", "aviso" ou "punicao". |
| `para_id` | INTEGER | não | Criança que recebe (aviso e punição). |
| `texto` | TEXT | sim | Conteúdo. |
| `pontos` | INTEGER | não | Moedas tiradas (punição). |
| `criada_em` | TEXT | sim | Envio. |
| `lida_em` | TEXT | não | Quando a criança tocou em "Entendi". |

Chaves estrangeiras: `para_id` → `usuarios.id` (apaga junto); `autor_id` → `usuarios.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `recompensas`

Prêmios da loja, para uma criança ou para todas.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `titulo` | TEXT | sim | Nome do prêmio. |
| `categoria` | TEXT | não | Agrupamento livre (ex.: Comida). |
| `emoji` | TEXT | não | Desenho. |
| `custo` | INTEGER | sim | Preço em moedas. |
| `ativa` | INTEGER | sim | 0 quando foi removida da loja. |
| `criada_em` | TEXT | sim | Criação. |
| `crianca_id` | INTEGER | não | Criança a quem se destina; vazio = todas (cada uma resgata uma vez). |

Chaves estrangeiras: `crianca_id` → `usuarios.id` (sem ação); `familia_id` → `familias.id` (apaga junto).

### Tabela `repeticoes`

Modelos de tarefa que se repetem em dias da semana (a tarefa do dia é criada quando alguém abre a lista).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `crianca_id` | INTEGER | sim | Criança. |
| `titulo` | TEXT | sim | Título. |
| `descricao` | TEXT | não | Detalhes. |
| `emoji` | TEXT | não | Desenho. |
| `pontos` | INTEGER | sim | Moedas de cada tarefa criada. |
| `dias` | TEXT | sim | Dias da semana (0 = domingo), por exemplo "1,2,3,4,5". |
| `ativa` | INTEGER | sim | 0 quando parou de repetir. |
| `criada_por` | INTEGER | não | Quem criou. |
| `criada_em` | TEXT | sim | Criação. |

Chaves estrangeiras: `criada_por` → `usuarios.id` (vira vazio); `crianca_id` → `usuarios.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `resgates`

Pedidos de prêmio feitos pelas crianças (a criança resgata cada prêmio uma vez).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `recompensa_id` | INTEGER | sim | Prêmio resgatado. |
| `crianca_id` | INTEGER | sim | Criança que resgatou. |
| `titulo` | TEXT | sim | Cópia do nome do prêmio no momento do resgate. |
| `custo` | INTEGER | sim | Cópia do preço cobrado. |
| `status` | TEXT | sim | "solicitado" ou "entregue". |
| `criado_em` | TEXT | sim | Quando foi pedido. |
| `entregue_em` | TEXT | não | Quando o responsável marcou como entregue. |

Chaves estrangeiras: `crianca_id` → `usuarios.id` (apaga junto); `recompensa_id` → `recompensas.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `sessoes`

Sessões abertas (guarda só o hash do token, nunca o token).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `token_hash` | TEXT (chave) | sim | Hash do token da sessão (chave da tabela). |
| `usuario_id` | INTEGER | sim | Dono da sessão. |
| `criada_em` | TEXT | sim | Quando foi aberta. |
| `expira_em` | TEXT | sim | Quando expira. |
| `pin_ate` | TEXT | não | Até quando a área dos pais fica destravada pelo PIN. |

Chaves estrangeiras: `usuario_id` → `usuarios.id` (apaga junto).

### Tabela `sistema`

Dados do próprio banco: quando ele nasceu e quantas vezes o servidor ligou com ele (serve para perceber se a hospedagem apaga o banco).

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `chave` | TEXT (chave) | sim | Nome do dado (criado_em, inicios). |
| `valor` | TEXT | sim | Valor do dado. |

### Tabela `tarefas`

Tarefas das crianças. Podem ser soltas ou fazer parte de um grupo, e podem ter sido criadas por uma repetição.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família. |
| `crianca_id` | INTEGER | sim | Criança que deve fazer a tarefa. |
| `titulo` | TEXT | sim | Título. |
| `descricao` | TEXT | não | Detalhes opcionais. |
| `pontos` | INTEGER | sim | Moedas da tarefa. Se for de um grupo, entra na soma paga quando o grupo todo for aprovado. |
| `prazo` | TEXT | não | Data limite (AAAA-MM-DD), opcional. |
| `status` | TEXT | sim | "pendente", "aguardando" (esperando aprovação), "aprovada" ou "negada". |
| `nota` | TEXT | não | Recado do responsável ao negar. |
| `criada_por` | INTEGER | não | Quem criou. |
| `criada_em` | TEXT | sim | Criação. |
| `enviada_em` | TEXT | não | Quando a criança marcou como feita. |
| `decidida_em` | TEXT | não | Quando foi aprovada ou negada. |
| `emoji` | TEXT | não | Desenho da missão. |
| `prova` | TEXT | não | Foto-prova opcional; é apagada quando o responsável decide. |
| `modelo_id` | INTEGER | não | Repetição que criou esta tarefa. |
| `grupo_id` | INTEGER | não | Grupo a que pertence, se houver. |

Chaves estrangeiras: `grupo_id` → `grupos.id` (apaga junto); `criada_por` → `usuarios.id` (vira vazio); `crianca_id` → `usuarios.id` (apaga junto); `familia_id` → `familias.id` (apaga junto).

### Tabela `uso_aparelho`



| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `crianca_id` | INTEGER (chave) | sim |  |
| `aparelho` | TEXT (chave) | sim |  |
| `dia` | TEXT (chave) | sim |  |
| `segundos` | INTEGER | sim |  |
| `atualizado_em` | TEXT | sim |  |

Chaves estrangeiras: `crianca_id` → `usuarios.id` (apaga junto).

### Tabela `uso_ia`

Quantas vezes o assistente consultou a OpenAI em cada dia, por família (familia_id 0 = total do servidor). Serve para o teto diário de gastos.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `dia` | TEXT (chave) | sim | Dia (AAAA-MM-DD, no fuso do sistema). |
| `familia_id` | INTEGER (chave) | sim | Família, ou 0 para o total do servidor. |
| `chamadas` | INTEGER | sim | Chamadas à OpenAI feitas nesse dia. |

### Tabela `uso_taskids`



| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim |  |
| `crianca_id` | INTEGER | sim |  |
| `inicio_ms` | INTEGER | sim |  |
| `fim_ms` | INTEGER | sim |  |

Chaves estrangeiras: `crianca_id` → `usuarios.id` (apaga junto).

### Tabela `usuarios`

As pessoas da família: responsáveis e crianças (campo papel). Crianças entram por link; responsáveis podem ter e-mail e senha.

| Coluna | Tipo | Obrigatória | O que guarda |
| --- | --- | --- | --- |
| `id` | INTEGER (chave) | sim | Identificador. |
| `familia_id` | INTEGER | sim | Família a que a pessoa pertence. |
| `nome` | TEXT | sim | Nome. |
| `idade` | INTEGER | não | Idade (usada nas crianças). |
| `papel` | TEXT | sim | "responsavel" ou "crianca". |
| `email` | TEXT | não | E-mail, só de quem entra com e-mail e senha. |
| `senha_hash` | TEXT | não | Senha embaralhada com scrypt e sal (nunca em texto). |
| `acesso_token_hash` | TEXT | não | Hash do token do link de acesso. Gerar um link novo invalida o anterior. |
| `ativo` | INTEGER | sim | 0 quando a pessoa foi desativada. |
| `criado_em` | TEXT | sim | Data e hora da criação. |
| `foto` | TEXT | não | Foto de perfil opcional (JPEG pequeno em data URL). |
| `avatar` | TEXT | não | Bichinho escolhido no lugar da foto. |
| `meta_recompensa_id` | INTEGER | não | Prêmio que a criança escolheu como meta. |
| `pin_hash` | TEXT | não | PIN da área dos pais, embaralhado (opcional). |
| `recuperacao_hash` | TEXT | não | Hash do código de recuperação da senha. |
| `pin_falhas` | INTEGER | sim | Erros de PIN seguidos. Cada 5 erros trava o PIN por mais tempo (15 min, 1 h, 24 h). Zera com um acerto. |
| `pin_falha_em` | INTEGER | não | Quando foi o último erro de PIN (depois de 7 dias sem erro, a contagem recomeça). |
| `pin_bloqueado_ate` | INTEGER | não | Instante (ms) até quando o PIN fica sem ser aceito. Vazio quando não há bloqueio. |
| `aceite_privacidade_em` | TEXT | não | Quando o responsável aceitou a política de privacidade (vazio em contas de crianças e em contas criadas antes do aceite existir). |
| `aceite_privacidade_versao` | TEXT | não | Versão da política que ele aceitou. |
| `acesso_valido_ate` | TEXT | não | Até quando o link de acesso deste membro vale. Cada uso renova (ACESSO_DIAS, 90 por padrão); vencido, só um link novo do responsável resolve. |
| `acesso_usado_em` | TEXT | não | Última vez que o link de acesso foi usado. O responsável vê isso em Família para estranhar um uso que não foi do membro. |

Chaves estrangeiras: `familia_id` → `familias.id` (apaga junto).
