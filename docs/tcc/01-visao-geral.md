# Visão geral

## O problema

A rotina das famílias pede que as crianças aprendam responsabilidade e disciplina, mas isso costuma virar disputa. Dois pontos aparecem com frequência:

- **Resistência infantil:** a criança resiste às tarefas de casa e aos deveres escolares quando elas são apenas obrigação.
- **Falta de ferramentas adequadas:** os métodos tradicionais (quadro de tarefas, lista na geladeira) acabam ignorados, e os aplicativos de tarefas e de mesada são pensados para adultos, com aparência de lista fria ou de aplicativo de banco.

## A proposta: TasKids

O **TasKids** ("transformando tarefas em conquistas") é um sistema web, instalável no celular, em que:

1. o **responsável** cria tarefas (soltas, repetidas ou reunidas em grupos);
2. a **criança** cumpre a missão e a marca como feita;
3. o responsável **aprova**, e a criança ganha **moedas virtuais**;
4. as moedas são trocadas por **prêmios que os próprios pais definem**.

Em volta disso, o sistema oferece elementos de jogo (níveis, medalhas, uma mascote que muda de nível), recursos para a criança pequena (desenhos, leitura em voz alta, sons) e recursos de segurança e comunicação para a família (PIN, avisos, um chat fechado só da família).

## Objetivos

**Objetivo geral:** desenvolver um sistema web de gerenciamento de tarefas domésticas e escolares, com recompensas, voltado ao público infantil e controlado pelos responsáveis.

**Objetivos específicos:**

- permitir que o responsável distribua tarefas por criança e acompanhe o que foi feito;
- transformar a conclusão das tarefas em moedas e prêmios, com regras claras e auditáveis;
- oferecer uma interface com apelo infantil (desenho, voz, sons, mascote) e uma área separada, mais sóbria, para os pais;
- proteger a privacidade da criança, mantendo toda a comunicação dentro da família;
- permitir que uma criança que mora em duas casas use o sistema nas duas.

## Público-alvo

- **Responsáveis:** mães, pais e outros adultos que organizam a rotina da casa.
- **Crianças:** o sistema foi desenhado para crianças em idade de alfabetização e anos iniciais, aproximadamente de 6 a 12 anos. Essa faixa é uma premissa de projeto e ainda não foi validada com famílias reais (o roteiro para validar está em `docs/TESTE-COM-FAMILIAS.md`).

## Escopo

**Dentro do escopo:** tarefas, repetições e grupos; aprovação; moedas, extrato, punição e bônus; loja de recompensas e metas; níveis e medalhas; avisos; chat da família; painel do responsável; PIN; recuperação de senha; modo demonstração; site instalável.

**Fora do escopo (nesta versão):** pagamentos reais ou mesada em dinheiro; aplicativo nativo nas lojas; notificações com o aplicativo fechado; envio de e-mail; conversa com pessoas de fora da família; vários idiomas.

## Como o TasKids responde às lacunas do mercado

| Lacuna observada nas soluções existentes | Resposta do TasKids |
| --- | --- |
| Foco em listas frias de tarefas | Missões com desenho, grupos, mascote que fala, níveis e medalhas |
| Aparência sem apelo infantil | Tema próprio para a criança: cores quentes, botões grandes, sons e confete |
| Pouca gamificação real | Moedas, sequência de dias com bônus, níveis, medalhas e metas |
| Pouca flexibilidade nos prêmios | Os pais criam os prêmios, para uma criança ou para todas, com o preço que quiserem |

## Tecnologias

- **Servidor:** Node.js 22.13 ou mais novo, com servidor HTTP próprio e o banco **SQLite** que já vem no Node (`node:sqlite`). Não há dependências externas, o que torna o sistema simples de instalar e reduz a superfície de ataque.
- **Cliente:** HTML, CSS e JavaScript puros (módulos ES, sem framework), com *service worker* e manifesto para o site ser instalável.
- **Testes:** o executor de testes do próprio Node (`node --test`).

## Glossário

| Termo | Significado |
| --- | --- |
| Missão | Tarefa vista pela criança |
| Moeda | Unidade de recompensa; o saldo é a soma dos lançamentos do extrato |
| Estrela (XP) | Pontos de experiência: somam as moedas ganhas e definem o nível |
| Grupo | Conjunto de tarefas cujas moedas só são pagas quando todas estão aprovadas |
| Casa | Cada família em que a criança tem conta (para pais separados) |
| Aviso | Recado do responsável para a criança, sem moedas |
| Punição | Moedas tiradas pelo responsável, com um aviso 👎 para a criança |
| Link de acesso | Endereço com um código secreto, usado por crianças e responsáveis sem senha |
| Código de recuperação | Código mostrado no cadastro, usado para criar uma senha nova |
| PIN | Código de 4 a 6 números que tranca a área dos pais |
