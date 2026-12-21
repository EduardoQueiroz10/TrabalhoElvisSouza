# Limitações e trabalhos futuros

## Limitações da versão atual

- A faixa etária (6 a 12 anos) é uma premissa, ainda não validada com famílias.
- As imagens da mascote em cada nível, e os quadros de boca aberta e de olhos fechados, ainda não existem: aparecem espaços em branco que aguardam as ilustrações. Sem os quadros extras, a mascote só balança ao falar.
- Sem notificações com o aplicativo fechado e sem e-mail.
- Pontos de segurança e privacidade listados no capítulo 8 (aceite no cadastro, exportação de dados, CSP, limites de tentativas em memória).
- Os testes de interface existem só como roteiros de desenvolvimento, fora do repositório.
- O banco é SQLite em arquivo, adequado a poucas famílias.

## Trabalhos futuros

**Para consolidar:** testes de interface versionados e rodando automaticamente; teste em aparelhos reais; teste de usabilidade com famílias (roteiro pronto); aceite explícito no cadastro e exportação dos dados; backup automático e empacotamento em contêiner; arquivamento de tarefas antigas.

**Novas funcionalidades:** recado em áudio gravado pelo responsável; reparação de uma punição por uma tarefa combinada; guarda-roupa da mascote comprado com moedas; cofrinho com bônus por esperar; missão da família (meta de todos os irmãos); modo por idade (menos texto para os menores); resumo semanal para imprimir; temas de época.

**Técnicos:** notificações com o aplicativo fechado (*Web Push*); atualização em tempo real no lugar da consulta periódica; banco de servidor para muitas famílias; histórico das ações dos responsáveis e "sair de todos os aparelhos"; validação de acessibilidade com usuários de leitor de tela.
