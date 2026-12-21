# Segurança e privacidade

O TasKids guarda dados de crianças, então segurança e privacidade fazem parte do projeto desde o início. Este capítulo lista o que foi feito e, com a mesma clareza, o que ainda falta.

## Ameaças e medidas

| Ameaça | Medida adotada |
| --- | --- |
| Vazamento do banco de dados | Senhas guardadas com **scrypt** (sal aleatório de 16 bytes). Tokens de sessão, links de acesso, códigos de recuperação e PIN guardados só como hash. |
| Adivinhar senha, código ou PIN | Limite de tentativas no login e na recuperação (por endereço de rede e e-mail) e no PIN (a cada 5 erros seguidos, espera de 15 min, depois 1 h, depois 24 h; o contador fica no banco e sobrevive a reinícios), com bloqueio temporário. |
| Descobrir se um e-mail tem conta | O login gasta o mesmo tempo e responde a mesma mensagem, exista ou não o e-mail. |
| Ver dados de outra família | Toda consulta filtra pela família da sessão; recursos de outra família respondem "não encontrado". Há teste automatizado para isso. |
| Criança usando a área dos pais | O perfil é conferido no **servidor**, não só na tela. Quem tem PIN só mexe na área dos pais enquanto ela estiver destravada (15 minutos de uso). |
| Injeção de SQL | Todos os comandos usam parâmetros (comandos preparados). |
| Injeção de scripts (XSS) | As telas são montadas com `createElement` e texto, sem `innerHTML`; o servidor valida tipo e tamanho de tudo que recebe. |
| Abuso do chat | Sem links e sem fotos, limite de 20 mensagens por minuto, o responsável pode deixar as crianças só lendo e apaga qualquer mensagem. |
| Link ou sessão esquecidos | Gerar um link novo invalida o anterior; a sessão expira em 30 dias; trocar a senha encerra as outras sessões. |
| Corpo de requisição enorme | Limite de 150 KB; as fotos são reduzidas no aparelho antes do envio e limitadas no servidor. |
| Dados de crianças indo para terceiros ou sendo rastreados sem decisão dos pais | A IA externa (OpenAI) e a localização ao vivo ficam **desligadas por padrão**. Só um responsável liga, confirmando que leu como os dados são usados; cada autorização ou revogação é registrada (quem, quando, versão do texto) e vale na hora. Revogar a localização encerra e apaga a posição das crianças. O responsável compartilha a própria posição por decisão própria; a criança nunca vê a posição de outra criança. |
| Custo e abuso do assistente de IA | Limite de mensagens por pessoa e teto diário de chamadas por família e do servidor; passou do teto, o assistente responde no modo simples. |
| Vazamento de detalhes da configuração | `/api/saude` é público e só informa que a API está no ar e a versão. O diagnóstico (e-mail, banco, backup) exige uma chave de administrador. |
| Conteúdo indevido nas respostas | Cabeçalho `X-Content-Type-Options: nosniff` e respostas da API sem cache. |

## Privacidade e a LGPD

**Dados guardados:** nome, e-mail e senha do responsável; nome, idade e foto (opcional) ou bichinho das crianças; tarefas, moedas, prêmios, avisos e mensagens do chat; foto de uma tarefa, só enquanto ela espera decisão.

**Princípios aplicados:**

- **Minimização:** só o que o sistema precisa. A foto é opcional e existe a opção de um bichinho no lugar dela.
- **Consentimento dos pais:** a conta e o cadastro das crianças são feitos pelo responsável. A LGPD (art. 14) pede consentimento específico de um dos pais ou do responsável para tratar dados de crianças.
- **Transparência:** a página de privacidade, dentro do sistema, explica o que é guardado e o que não é.
- **Exclusão:** o responsável apaga todos os dados da família em Meu perfil; remover uma pessoa apaga os dados dela.
- **Retenção curta:** o chat guarda só as últimas 500 mensagens e a foto-prova é apagada na decisão.
- **Sem terceiros:** não há anúncios, rastreadores, ferramentas de estatística nem envio de dados para fora. A leitura em voz alta usa a voz do próprio aparelho.
- **Comunicação fechada:** a criança só se comunica com a própria família.

## Limitações conhecidas

Estes pontos são honestos e merecem entrar no capítulo de limitações do trabalho:

- **Aceite só para contas novas.** O cadastro e o convite exigem que o responsável marque que leu a política de privacidade, e o servidor guarda quando e qual versão. Contas criadas antes desse recurso não têm o registro e ainda não são convidadas a aceitar.
- **Sem exportação dos dados.** Existe a exclusão, mas não o botão "baixar os meus dados".
- **CSP com estilos inline.** A `Content-Security-Policy` e o `X-Frame-Options` estão configurados, mas a política ainda aceita `style-src 'unsafe-inline'`.
- **Token no navegador.** O token de sessão fica no armazenamento do navegador. Como o código não usa `innerHTML`, o risco de XSS é baixo, mas o token seria exposto se houvesse uma falha.
- **PIN curto.** Um PIN de 4 a 6 números tem pouca variedade; o bloqueio progressivo (15 min, 1 h, 24 h a cada 5 erros) reduz o risco, mas não o elimina.
- **Alguns limites de tentativas na memória do servidor.** Os do login, da recuperação e do envio de e-mails zeram quando o servidor reinicia e não se somam entre vários servidores. O do PIN e o teto diário da IA ficam no banco.
- **Sem segundo fator.** O cadastro e a recuperação de senha confirmam o e-mail por código, mas o login usa só e-mail e senha.
- **HTTPS depende da hospedagem.** Em uso real, o site precisa ser publicado com HTTPS.
- **Banco experimental.** O módulo `node:sqlite` é marcado como experimental no Node; para muitas famílias, vale migrar para um banco de servidor.
- **Backup manual.** Copiar a pasta `backend/data/` com o servidor parado.
