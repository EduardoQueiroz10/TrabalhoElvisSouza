<!-- Gerado por scripts/gerar-docs.js. Não edite à mão. -->

## Rotas da API

A API tem 79 rotas, todas em JSON. "Quem usa" é o perfil que a rota exige.

### Conta e acesso

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| POST | `/api/auth/acesso` | Público | Entra com o link de acesso (crianças e responsáveis sem senha). |
| POST | `/api/auth/cadastro` | Público | Valida o cadastro (inclusive o aceite da política de privacidade) e manda um código de 6 números por e-mail; a conta só é criada depois de confirmar. |
| POST | `/api/auth/cadastro/confirmar` | Público | Confere o código do e-mail, cria a família, o responsável e as crianças; devolve os links de acesso e o código de recuperação. |
| POST | `/api/auth/convite/aceitar` | Público | Quem recebeu o convite cria nome e senha, aceita a política de privacidade e entra na família como responsável. |
| POST | `/api/auth/convite/ver` | Público | Mostra para quem recebeu o convite a família e o e-mail convidados. |
| POST | `/api/auth/login` | Público | Entra com e-mail e senha. |
| POST | `/api/auth/logout` | Quem está logado | Encerra a sessão. |
| GET | `/api/auth/me` | Quem está logado | Dados de quem está logado. |
| PATCH | `/api/auth/me` | Quem está logado | Altera nome, foto ou bichinho. |
| POST | `/api/auth/pin` | Responsável | Define ou troca o PIN da área dos pais. |
| POST | `/api/auth/pin/bloquear` | Quem está logado | Tranca a área dos pais agora. |
| POST | `/api/auth/pin/remover` | Responsável | Remove o PIN. |
| POST | `/api/auth/pin/validar` | Quem está logado | Destrava a área dos pais com o PIN. |
| POST | `/api/auth/recuperacao/novo` | Responsável | Gera outro código de recuperação (pede a senha). |
| POST | `/api/auth/recuperar` | Público | Troca a senha com o código de recuperação e devolve um código novo. |
| POST | `/api/auth/recuperar/pedir` | Público | Manda um código de 6 números para o e-mail da conta (a resposta é sempre a mesma). |
| POST | `/api/auth/senha` | Quem está logado | Troca a senha (pede a atual) e encerra as outras sessões. |

### Conversa e avisos

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| GET | `/api/avisos` | Quem está logado | Lista os avisos (a criança vê os dela; o responsável vê os enviados). |
| POST | `/api/avisos` | Responsável | Envia um aviso para uma criança ou para todas. |
| POST | `/api/avisos/:id/lido` | Criança | A criança confirma com "Entendi". |
| GET | `/api/chat` | Quem está logado | Mensagens do chat da família. |
| POST | `/api/chat` | Quem está logado | Escreve no chat (sem links; limite por minuto). |
| DELETE | `/api/chat/:id` | Quem está logado | Apaga uma mensagem (o autor ou o responsável). |
| PATCH | `/api/chat/config` | Responsável | Liga ou desliga a escrita das crianças no chat. |
| POST | `/api/chat/lido` | Quem está logado | Marca o chat como lido. |

### undefined

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| GET | `/api/consentimentos` | Quem está logado | Mostra se a família autorizou a IA externa e a localização (qualquer pessoa da família). |
| POST | `/api/consentimentos/:finalidade` | Responsável | O responsável autoriza ou revoga "ia" ou "localizacao". Para autorizar, precisa confirmar que leu (ciente). |
| POST | `/api/ia/chat` | Quem está logado | Conversa com a assistente Raposinha: IA (OpenAI) quando há chave e modo simples, só com os dados da própria conta, quando não há. |
| GET | `/api/ia/sugestoes` | Quem está logado | Perguntas prontas para mostrar na abertura da conversa, escolhidas conforme a conta. |
| GET | `/api/localizacao` | Responsável |  |
| POST | `/api/localizacao/encerrar/:id` | Responsável |  |
| POST | `/api/localizacao/iniciar` | Público |  |
| POST | `/api/localizacao/parar` | Público |  |
| POST | `/api/localizacao/ponto` | Público |  |
| GET | `/api/tempo-uso` | Responsável |  |
| POST | `/api/tempo-uso/aparelho` | Criança |  |
| POST | `/api/tempo-uso/ios-manual` | Responsável |  |
| POST | `/api/tempo-uso/registrar` | Criança |  |

### Saúde e demonstração

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| POST | `/api/demo/reiniciar` | Público | Só no modo demonstração: apaga tudo e recria a família de exemplo. |
| GET | `/api/saude` | Público | Confere se a API está no ar, em que versão e se o modo demonstração está ligado. Não mostra nada da configuração. |
| GET | `/api/saude/diagnostico` | Público | Como o servidor está configurado (e-mail, assistente e seu uso no dia, banco, backup). Exige ADMIN_TOKEN no cabeçalho Authorization: Bearer. |

### Acompanhamento

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| GET | `/api/extrato` | Quem está logado | Extrato de moedas (os últimos 100 movimentos). |
| GET | `/api/painel` | Responsável | Painel do responsável: totais, gráficos e uma linha por criança. |
| GET | `/api/progresso` | Quem está logado | Nível, conquistas, sequência de dias e gráfico da semana. |
| GET | `/api/resumo` | Quem está logado | Números rápidos do topo da tela: saldo, nível, pendências, mensagens novas. |

### Família

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| DELETE | `/api/familia` | Responsável | Apaga a família inteira (pede a senha). |
| GET | `/api/familia` | Responsável | Dados da família e dos membros. |
| PATCH | `/api/familia` | Responsável | Renomeia a família. |
| GET | `/api/familia/convites` | Responsável | Lista os convites pendentes da família. |
| POST | `/api/familia/convites` | Responsável | Convida outro responsável por e-mail para a mesma família. |
| DELETE | `/api/familia/convites/:id` | Responsável | Cancela um convite pendente. |
| POST | `/api/familia/membros` | Responsável | Adiciona uma criança ou outro responsável e gera o link dele. |
| DELETE | `/api/familia/membros/:id` | Responsável | Remove um membro (tarefas e moedas dele vão junto). |
| PATCH | `/api/familia/membros/:id` | Responsável | Altera um membro. |
| POST | `/api/familia/membros/:id/ajuste` | Responsável | Dá ou tira moedas com um motivo; tirar é uma punição e a criança recebe um aviso. |
| POST | `/api/familia/membros/:id/link` | Responsável | Gera um link de acesso novo (o anterior deixa de valer). |

### Grupos de tarefas

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| POST | `/api/grupos` | Responsável | Cria um grupo de tarefas (de uma vez só ou que se repete). |
| DELETE | `/api/grupos/:id` | Responsável | Exclui o grupo (ou para de repetir); grupo já pago não se exclui. |
| POST | `/api/grupos/:id/aprovar` | Responsável | Aprova de uma vez as tarefas do grupo que estão esperando. |
| GET | `/api/grupos/modelos` | Responsável | Lista os grupos que se repetem. |

### Recompensas e loja

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| PATCH | `/api/meta` | Criança | A criança escolhe (ou tira) um prêmio como meta. |
| GET | `/api/recompensas` | Quem está logado | Loja: a criança vê o que é para ela e ainda não resgatou; o responsável vê o que ainda está disponível. |
| POST | `/api/recompensas` | Responsável | Cria um prêmio para uma criança ou para todas. |
| DELETE | `/api/recompensas/:id` | Responsável | Remove o prêmio da loja. |
| PATCH | `/api/recompensas/:id` | Responsável | Edita um prêmio. |
| POST | `/api/recompensas/:id/resgatar` | Criança | A criança troca moedas por um prêmio (uma vez por criança). |
| GET | `/api/resgates` | Quem está logado | Lista os resgates. |
| POST | `/api/resgates/:id/entregar` | Responsável | O responsável marca o prêmio como entregue. |

### Tarefas

| Método | Rota | Quem usa | O que faz |
| --- | --- | --- | --- |
| GET | `/api/repeticoes` | Responsável | Lista as tarefas que se repetem. |
| POST | `/api/repeticoes` | Responsável | Cria uma tarefa que se repete em dias da semana. |
| DELETE | `/api/repeticoes/:id` | Responsável | Para de repetir. |
| GET | `/api/tarefas` | Quem está logado | Lista as tarefas (a criança vê só as dela) e cria as repetições do dia. |
| POST | `/api/tarefas` | Responsável | Cria uma tarefa para uma criança. |
| DELETE | `/api/tarefas/:id` | Responsável | Exclui uma tarefa (não vale para aprovadas nem para tarefas de grupo). |
| PATCH | `/api/tarefas/:id` | Responsável | Edita uma tarefa. |
| POST | `/api/tarefas/:id/aprovar` | Responsável | Aprova e paga as moedas (ou fecha o grupo, quando era a última tarefa dele). |
| POST | `/api/tarefas/:id/concluir` | Criança | A criança marca a tarefa como feita (com foto opcional). |
| POST | `/api/tarefas/:id/negar` | Responsável | Devolve para refazer, com um recado. |
| GET | `/api/tarefas/:id/prova` | Responsável | Foto-prova da tarefa, enquanto ela espera decisão. |
