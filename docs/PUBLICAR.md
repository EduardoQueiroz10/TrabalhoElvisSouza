# Como colocar o TasKids no ar

O projeto roda como **um único serviço Node**: a API entrega o site já construído (`frontend/dist`) na mesma porta. Não é preciso configurar CORS nem o endereço da API.

Eu não consigo publicar por vocês (precisa das suas contas). Este guia é o caminho que o projeto foi preparado para seguir, com a **Render** como exemplo; confira as telas e os preços nos sites, que mudam.

## Antes de tudo: o que a hospedagem precisa ter

- **Node 22.13 ou mais novo** (o `render.yaml` já pede a versão 22).
- **Disco persistente**, porque o banco é um arquivo SQLite. O plano grátis da Render não tem disco e "dorme" depois de 15 minutos parado, então só serve para testar: as contas somem.
- **HTTPS** (a Render dá de graça). O app instalável no celular e a câmera dependem dele.

Custo na Render (conferir no site): serviço **Starter**, cerca de **US$ 7 por mês**, mais o disco, cerca de **US$ 0,25 por GB por mês** (1 GB basta). Alternativas: Railway com volume ou uma VPS própria.

## Passo 1: testar no seu computador

1. `npm run instalar` (uma vez) e `npm run dev`. Sem chave de e-mail, o código de 6 números aparece no terminal.
2. Crie uma conta, teste "Esqueci minha senha" e o convite para o outro responsável.
3. `npm test` deve passar tudo (API e telas).
4. Para ver como fica em produção: `npm run build`, depois `npm start`, e abra `http://localhost:3000`.

## Passo 2: e-mail de verdade (Brevo)

O sistema envia pela API HTTP da Brevo. O plano grátis dá 300 e-mails por dia.

1. Crie a conta em brevo.com e peça/confirme a liberação para enviar e-mails (a conta pode passar por uma análise).
2. Cadastre e **verifique o e-mail remetente** (Remetentes e IPs). Pode ser um Gmail seu; sem domínio próprio, parte dos e-mails pode cair no spam. Para uso sério, use um domínio e configure SPF/DKIM.
3. Em SMTP e API > Chaves de API, crie uma chave e guarde.

Para testar no seu computador com e-mail real: copie `backend/.env.example` para `backend/.env`, preencha `BREVO_API_KEY` e `EMAIL_REMETENTE` e rode `node --env-file=.env src/server.js` dentro de `backend`.

## Passo 3: GitHub

1. Crie um repositório (pode ser privado) e suba a pasta `taskids` inteira, com o `render.yaml` na raiz.
2. O `.gitignore` já deixa de fora `node_modules`, `dist`, `.env` e o banco. **Nunca** suba a chave da Brevo.

## Passo 4: Render

1. Crie a conta em render.com e conecte o GitHub.
2. **New > Blueprint**, escolha o repositório. A Render lê o `render.yaml` (serviço, build, disco de 1 GB e variáveis) e pede os valores que estão em branco.
3. Preencha:
   - `BREVO_API_KEY`: a chave do passo 2.
   - `EMAIL_REMETENTE`: o e-mail verificado na Brevo.
   - `FRONTEND_URL`: o endereço do serviço, ex.: `https://taskids.onrender.com` (sem barra no fim). Se o nome `taskids` já estiver ocupado, a Render muda o endereço: confira o endereço real e corrija a variável depois. Ela é usada nos links do e-mail de convite.
4. Aguarde o primeiro deploy (alguns minutos).

## Passo 5: conferir

- Abra `https://SEU-ENDERECO/api/saude`: deve responder `{"ok":true,"versao":...}`.
- Abra o site, crie uma conta com um e-mail seu: o código deve chegar (olhe o spam).
- Convide outro e-mail para ser responsável e abra o link do convite.
- Crie uma tarefa e faça um resgate. Em **Manual Deploy > Restart**, reinicie e confira que a conta continua lá (prova de que o disco funciona).

## As contas somem depois de um tempo? (o banco não é salvo)

Isso quase sempre quer dizer que a hospedagem **apaga o disco** quando reinicia. O SQLite é um arquivo; se ele fica num disco temporário, some junto.

**Como confirmar (1 minuto):** chame o diagnóstico (veja "Diagnóstico do servidor" abaixo) e olhe `banco`:
- `criadoEm` sempre de **hoje**, ou `inicios` sempre **1** = o banco é recriado do zero a cada reinício (disco temporário).
- `criadoEm` antigo e `inicios` crescendo = o banco está sendo mantido (o problema é outro).
- No log da Render, a linha `Banco: N conta(s). Criado em ...` mostra o mesmo a cada vez que liga. Se aparecer `ATENÇÃO: o banco NÃO está em /var/data`, esse é o motivo.

**Causas comuns na Render:**
1. O serviço está no plano **Free**: não tem disco, e ainda "dorme" depois de 15 minutos parado (ao acordar, o disco volta vazio).
2. O serviço está no **Starter**, mas falta o disco, ou `DB_PATH` não aponta para ele.

**Solução definitiva (recomendada):** plano **Starter** + **Disco** (Settings > Disks > mount path `/var/data`, 1 GB) + variável `DB_PATH=/var/data/taskids.db`. Depois de salvar, crie uma conta, reinicie o serviço (Manual Deploy > Restart) e confira que ela continua lá e que `inicios` subiu.

**Solução grátis (cópia no GitHub):** para quem fica no plano Free. O servidor guarda uma cópia **criptografada** do banco num repositório privado do GitHub e a restaura sozinho quando acorda. Passo a passo:
1. No GitHub, crie um repositório **privado** só para isso (por exemplo `taskids-backup`), com qualquer arquivo inicial (um README).
2. Em GitHub > Settings > Developer settings > **Fine-grained tokens** > Generate new token: escolha **apenas** esse repositório e, em Permissions > Repository, **Contents: Read and write**. Copie o token.
3. Na Render > Environment, crie:
   - `BACKUP_GITHUB_TOKEN`: o token do passo 2.
   - `BACKUP_GITHUB_REPO`: `seuusuario/taskids-backup`.
   - `BACKUP_SENHA`: uma frase longa que só vocês sabem. **Guardem esta senha:** sem ela a cópia não abre.
   - (opcional) `BACKUP_INTERVALO_MIN`: de quantos em quantos minutos copiar (padrão 5).
4. Salve. No log aparece `Backup: ligado` e `Backup: cópia enviada ao GitHub`. O diagnóstico mostra `"backup": true`.
5. Teste: crie uma conta, espere o log mostrar uma cópia enviada, faça **Manual Deploy > Clear build cache & deploy** (ou espere o serviço dormir e acordar). No log deve aparecer `Backup: banco restaurado do GitHub`, e a conta continua lá.

6. Ensaio de restauração, para saber que a cópia realmente abre: no seu computador, preencha `BACKUP_GITHUB_TOKEN`, `BACKUP_GITHUB_REPO` e `BACKUP_SENHA` em `backend/.env` (os mesmos valores da Render) e rode `npm run backup:verificar`. Ele baixa a cópia para uma pasta temporária, confere se o banco está íntegro e mostra quantas famílias e contas ela tem. Não mexe no banco do site. Repita de vez em quando, e sempre antes de apresentar.

Limites honestos dessa solução: se o servidor for derrubado de repente, perdem-se as mudanças dos últimos minutos desde a última cópia; o servidor demora um pouco mais para acordar; e o repositório ganha um commit a cada cópia (por isso só envia quando algo mudou). Se a cópia não puder ser restaurada (senha errada ou GitHub fora do ar), o servidor **não envia cópias novas** nessa execução, para não apagar a cópia boa com um banco vazio, e avisa no log. **Com disco persistente, deixe as variáveis `BACKUP_*` em branco.**

## O e-mail não chega? Diagnóstico em 3 minutos

1. **Chame o diagnóstico** (veja "Diagnóstico do servidor" abaixo). A resposta mostra como o servidor está configurado, sem revelar nenhuma chave:
   - `"email":"brevo"`: as variáveis estão certas na hospedagem. Vá ao passo 2.
   - `"email":"simulado"`: **faltam `BREVO_API_KEY` ou `EMAIL_REMETENTE`** (ou estão em branco) em Environment. Preencha as duas, salve e espere o redeploy. Enquanto isso, o código só aparece no log.
2. **Leia o log da hospedagem** (Render: serviço > Logs) logo depois de tentar criar uma conta. A linha `A Brevo recusou o envio (NNN)` traz uma `DICA` dizendo o que fazer:
   - `401`: chave errada, ou a Brevo bloqueou o endereço do servidor (Brevo > Security > Authorised IPs: desative o bloqueio).
   - `400`: o remetente não está verificado (Brevo > Senders, Domains & Dedicated IPs).
   - `403`: a conta da Brevo ainda não foi liberada para enviar (veja o aviso no painel dela).
3. **Brevo > Transactional > Logs** mostra cada envio. Se aparece "Delivered" e nada na caixa de entrada, olhe o **spam** do Gmail.

Ao ligar, o servidor também escreve no log uma linha dizendo se o e-mail está configurado (`E-mail: Brevo configurada.`) ou simulado.

## Assistente Raposinha (chatbot)

O botão "🦊 Ajuda IA" funciona de dois jeitos:

- **Modo simples (padrão, grátis):** responde por regras, usando só os dados da própria conta (moedas, missões, loja). Nada sai do servidor. É o que roda sem nenhuma configuração, e também o que assume se a OpenAI falhar.
- **Modo IA:** com a variável `OPENAI_API_KEY` (e, se quiser, `OPENAI_MODEL`, padrão `gpt-4.1-mini`) o servidor passa a consultar a OpenAI. A chave fica só no servidor; **nunca** no código nem no GitHub. A API da OpenAI é cobrada à parte do ChatGPT (confira o custo). Os dados enviados são a pergunta e um pequeno contexto da conta, e a tela de Privacidade já avisa isso.

O diagnóstico mostra `"assistente":"openai"` ou `"assistente":"simples"`.

**Consentimento:** a OpenAI só é chamada para famílias em que um responsável autorizou em Meu perfil > Autorizações da família. Sem isso, o assistente usa o modo simples. Famílias criadas antes dessa versão precisam autorizar de novo.

**Teto de gastos:** para a conta da OpenAI não estourar, cada família faz até `IA_MAX_DIA_FAMILIA` chamadas por dia (padrão 150) e o servidor inteiro até `IA_MAX_DIA_GERAL` (padrão 1500). Passou do teto, o assistente responde no modo simples até o dia seguinte, sem erro para quem usa. O diagnóstico mostra `ia.chamadasHoje`.

## Diagnóstico do servidor

`/api/saude` é público e só diz que a API está no ar e a versão. A configuração (e-mail, assistente, banco, backup) fica em `/api/saude/diagnostico`, que exige a variável `ADMIN_TOKEN` (16 caracteres ou mais; no `render.yaml` a Render gera uma, e ela aparece em Environment). Como o navegador não envia o cabeçalho sozinho, use o terminal:

```
curl -H "Authorization: Bearer SEU_ADMIN_TOKEN" https://SEU-ENDERECO/api/saude/diagnostico
```

Sem `ADMIN_TOKEN` configurado, essa rota responde 404.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `DB_PATH` | Onde fica o banco, dentro do disco persistente (`/var/data/taskids.db`). |
| `FRONTEND_URL` | Endereço público do site, sem barra no fim. Usado nos links dos e-mails. |
| `BREVO_API_KEY` | Chave da API da Brevo. Sem ela, o código só aparece no log e ninguém recebe nada. |
| `EMAIL_REMETENTE` | E-mail remetente verificado na Brevo. |
| `EMAIL_NOME` | Nome do remetente (padrão `TasKids`). |
| `EMAIL_MAX_HORA` | Limite geral de e-mails por hora (padrão 100). |
| `FUSO_MINUTOS` | Fuso dos "dias" nos gráficos e sequências. Brasília = `-180`. |
| `SESSAO_DIAS` | Quantos dias a pessoa continua logada (padrão 30). |
| `OPENAI_API_KEY` | Opcional. Liga o modo IA da Raposinha; sem ela, vale o modo simples. |
| `OPENAI_MODEL` | Opcional. Modelo da OpenAI (padrão `gpt-4.1-mini`). |
| `EMAIL_MAX_HORA_IP` | Opcional. Quantos pedidos de código por hora cada IP pode fazer (padrão 10). Protege a cota de e-mails. |
| `BACKUP_GITHUB_TOKEN`, `BACKUP_GITHUB_REPO`, `BACKUP_SENHA` | Opcionais. Cópia criptografada do banco no GitHub, para hospedagem sem disco persistente (veja acima). |
| `DEMO` | **Não defina em um site real.** Liga o painel de demonstração, que permite apagar tudo. |

## Depois de publicar

- **Atualizar o site:** dê `git push`; a Render refaz o build e reinicia sozinha. Se mudar o visual, aumente a versão `CACHE` em `frontend/public/sw.js` para os navegadores largarem as cópias antigas.
- **Backup:** o banco é o arquivo `/var/data/taskids.db`. Baixe uma cópia de tempos em tempos (a Render também oferece snapshots do disco; confira nas configurações do disco).
- **Cuidado:** um disco impede que a Render troque a versão sem uma pequena pausa; é normal o site ficar fora do ar por alguns segundos a cada deploy.
- **Privacidade:** o sistema guarda dados de crianças. Antes de abrir para muita gente, revise a LGPD com um profissional (veja a tela de Privacidade).

## Só para a apresentação do TCC, sem hospedar

1. `npm run build` (uma vez) e `npm run demo`.
2. Abra `http://localhost:3000` e use o painel "Modo demonstração" no login.
3. Para mostrar no celular da banca, exponha a porta 3000 com um túnel HTTPS (`ngrok http 3000` ou túnel rápido do Cloudflare).
