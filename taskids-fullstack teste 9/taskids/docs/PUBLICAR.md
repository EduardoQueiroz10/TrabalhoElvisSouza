# Como colocar o TasKids no ar

O projeto roda como **um único serviço Node**: a API entrega o site (pasta `frontend`) na mesma porta. Basta hospedar o back-end, sem CORS e sem configurar o endereço da API.

Eu não publiquei o sistema em nenhuma hospedagem (não tenho como daqui). Este guia é o caminho que o projeto foi preparado para seguir; confira as telas de cada serviço, que mudam com o tempo.

## O que a hospedagem precisa ter

- **Node 22.13 ou mais novo.**
- **Disco persistente.** O banco é um arquivo SQLite (`backend/data/`). Se o disco for apagado a cada reinício, as contas e os dados somem.
- **HTTPS.** O app instalável no celular e a câmera fora do `localhost` só funcionam com HTTPS. Quase toda hospedagem já entrega.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `PORT` | Porta do serviço (a hospedagem costuma definir sozinha). |
| `DB_PATH` | Onde fica o banco. Aponte para o disco persistente, por exemplo `/var/data/taskids.db`. |
| `FUSO_MINUTOS` | Fuso dos "dias" nos gráficos e nas sequências. Brasília = `-180`. |
| `SESSAO_DIAS` | Quantos dias a pessoa continua logada (padrão 30). |
| `DEMO` | **Não defina em um site real.** Liga o painel de demonstração, que permite apagar tudo. |

Comando de início: `node backend/src/server.js` (ou `npm --prefix backend start`).

## Opções

**1. Render, Railway ou Fly.io (serviço Node com volume/disco).** Crie um serviço Node apontando para o repositório, defina as variáveis acima e anexe um disco persistente montado na pasta do `DB_PATH`. Atenção: planos gratuitos que não têm disco persistente apagam o banco a cada deploy ou reinício. Serve para testar, não para guardar dados de verdade.

**2. VPS própria** (qualquer servidor Linux com Node). Rode o back-end com um gerenciador de processos e coloque na frente um proxy com HTTPS (Caddy ou Nginx).

**3. Só para a apresentação do TCC, sem hospedar.** No seu notebook:

1. `npm run demo`
2. Abra `http://localhost:3000` e use o painel "Modo demonstração" no login (entrar como Maria, abrir as crianças em outra aba, reiniciar os dados).
3. Para mostrar no celular da banca, exponha a porta 3000 com um túnel HTTPS (por exemplo `ngrok http 3000` ou o túnel rápido do Cloudflare) e abra o endereço que ele mostrar.

## Depois de publicar

- Abra `/api/saude`: deve responder `{"ok":true,...}`.
- Faça um cadastro de teste, uma tarefa e um resgate.
- **Backup:** com o serviço parado, copie a pasta `data/` inteira (os três arquivos `taskids.db*`).
- Se mudar algo do site, aumente a versão em `frontend/sw.js` (`CACHE`) para o navegador largar as cópias antigas.
