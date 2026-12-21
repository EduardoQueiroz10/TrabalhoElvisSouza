# Arquitetura

## Visão geral

O TasKids tem três partes: o **navegador**, que mostra as telas e guarda a sessão; a **API em Node.js**, que concentra as regras de negócio e a segurança; e o **banco SQLite**, um arquivo único. A mesma API também entrega os arquivos do site, então o sistema inteiro pode rodar como um único serviço.

![Arquitetura do TasKids](img/arquitetura.png){width=100%}

## Camadas

**Navegador.** O site é uma aplicação de página única em React (construída com Vite). Cada tela é um componente em `frontend/src/pages`, o roteamento usa o React Router e os trechos compartilhados ficam em `components` e `lib`:

| Arquivo | Função |
| --- | --- |
| `lib/api.js` | Único ponto de contato com o servidor: monta as chamadas, trata erros e pede o PIN quando a área dos pais está trancada |
| `lib/base.js` | Sessão, contas guardadas (as "casas" da criança) e endereços das páginas |
| `lib/hooks.js` | `useSessao`, `useDados` (carrega e recarrega quando o topo avisa de novidades) e `useAcao` (bloqueia clique duplo e mostra erros) |
| `components/Topo.jsx` | Barra do topo, proteção das telas por perfil, selos de novidades e avisos ao vivo |
| `components/ui.jsx`, `Sobreposicoes.jsx` | Peças de tela (avatar, vale, gráfico, mascote) e janelas: avisos, confirmação e PIN |
| `lib/voz.js`, `som.js`, `raposa-fala.js` | Leitura em voz alta (escolha da voz feminina), sons curtos e a mascote falando e piscando junto com a leitura |
| `lib/emoji.js`, `niveis.js`, `foto.js`, `efeitos.js`, `bus.js` | Emoji das tarefas, imagem da mascote por nível, redução de fotos, confete e a ponte entre o código comum e as janelas |

Em produção, `npm run build` gera a pasta `frontend/dist` (cerca de 85 KB comprimidos) e a própria API a entrega; qualquer endereço de tela recebe o `index.html` e o React escolhe a tela.

**API.** O servidor HTTP é próprio (`http.js`, `app.js`). Todo pedido passa por: cabeçalhos de segurança e CORS, leitura do corpo com limite de tamanho, roteador, `autenticar` (confere a sessão) e `exigirPapel` (confere o perfil e o PIN). As regras ficam em módulos por assunto:

| Módulo | Assunto |
| --- | --- |
| `auth.js` | Cadastro, login, link de acesso, senha, recuperação, PIN |
| `familia.js` | Família, membros e ajuste de moedas |
| `tarefas.js` | Tarefas, repetições, aprovação, foto-prova e bônus |
| `grupos.js` | Grupos de tarefas e o pagamento do grupo |
| `recompensas.js` | Loja, resgates e metas |
| `mensagens.js` | Chat da família, avisos e punições |
| `progresso.js` | Resumo, nível, medalhas, extrato e painel |
| `demo.js` | Dados do modo demonstração |

**Banco.** SQLite com chaves estrangeiras ligadas, índices e migrações numeradas (hoje na versão 7). O banco fica em `backend/data/` e usa o modo WAL, que cria arquivos auxiliares ao lado do principal.

## Estrutura de pastas

```
taskids/
  backend/
    src/            app, servidor, banco, segurança, validação e os módulos de negócio
    tests/          testes automatizados da API
  frontend/
    index.html, vite.config.js
    public/         imagens, sw.js e manifest.webmanifest
    src/            main.jsx, App.jsx (rotas), estilo.css
      pages/        uma tela por arquivo (Login, Cadastro, Perfil, Conversa,
                    responsavel/..., crianca/...)
      components/   topo, janelas e peças de tela
      lib/          api, sessão, voz, som e funções de ajuda
    tests/          testes das telas (React + back-end de verdade)
  docs/             documentação (esta pasta e a referência da API)
  scripts/          desenvolvimento e geração da documentação
```

O projeto tem cerca de 5.400 linhas, contando a API (1.700), os testes (800), as páginas e módulos do cliente (2.400), o estilo (300) e os scripts (300).

## Decisões de projeto

| Decisão | Motivo |
| --- | --- |
| Back-end sem dependências; site em React + Vite | O back-end continua sem pacotes de terceiros. No site, o React organiza as telas em componentes reaproveitáveis e o Vite faz o build. O CSS próprio foi mantido (sem Tailwind) |
| SQLite em arquivo único | Uma família gera pouco dado; é simples de instalar e de copiar para backup. Para muitas famílias, o caminho natural é migrar para PostgreSQL |
| Moedas como livro-caixa | Cada ganho ou gasto é um lançamento; o saldo é a soma. Dá auditoria, extrato e evita que o saldo "mude sozinho" |
| Regras na API, não na tela | A tela pode ser trocada ou adulterada; as regras (saldo, uma vez por criança, grupo só paga no fim) valem sempre |
| Isolamento por família em toda consulta | Garante que uma família nunca veja dados de outra |
| Avisos por consulta periódica | Mais simples que conexões permanentes: 20 segundos para o painel e as missões, 4 segundos no chat |
| API que também entrega o site | Publicação em um único serviço e sem CORS no mesmo domínio |
| Site instalável (PWA) | A criança abre pelo ícone, sem loja de aplicativos |

## Como as novidades chegam à tela

Cada página interna consulta o resumo (`GET /api/resumo`) a cada 20 segundos. Se o saldo subiu, a criança vê o confete e o aviso das moedas; se chegou missão, recado ou mensagem, aparece um aviso. A página da conversa consulta a cada 4 segundos. O sistema não envia notificações com o navegador fechado.
