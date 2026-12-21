# Documentação técnica do TasKids

Esta pasta reúne a documentação para o trabalho de conclusão de curso. Boa parte dela é **gerada do próprio sistema**, para ficar sempre fiel ao código.

## Conteúdo

| Arquivo | Assunto |
| --- | --- |
| `01-visao-geral.md` | Problema, proposta, objetivos, escopo e glossário |
| `02-requisitos.md` | Requisitos funcionais, não funcionais e regras de negócio |
| `03-casos-de-uso.md` | Atores, diagrama e descrição dos casos de uso |
| `04-arquitetura.md` | Arquitetura, camadas, estrutura de pastas e decisões |
| `05-modelo-de-dados.md` + `gerados/modelo-de-dados.md` | Diagrama ER e dicionário de dados (**gerado do banco**) |
| `06-fluxos.md` | Estados da tarefa e diagramas de sequência |
| `07-interface-da-api.md` + `gerados/api.md` | Convenções e todas as rotas (**gerado do código**) |
| `08-seguranca-e-privacidade.md` | Medidas, LGPD e limitações |
| `09-telas.md` | Capturas das telas |
| `10-testes.md`, `gerados/testes.md`, `10b-testes-navegador.md` | Estratégia, resultado da suíte (**gerado, rodando os testes**) e verificações em navegador |
| `11-limitacoes-e-trabalhos-futuros.md` | O que falta e o que vem depois |
| `diagramas/` | Fontes dos diagramas (`.mmd` em Mermaid, `.dot` em Graphviz). O diagrama ER (`er.dot`) é gerado do banco |
| `img/` | Diagramas e capturas de tela já prontos |
| `documentacao-tecnica.docx` | Tudo reunido em um documento Word, com sumário |

## Atualizar depois de mudar o sistema

1. `node scripts/gerar-docs.js` refaz o dicionário de dados, o diagrama ER (`diagramas/er.dot`), a tabela de rotas e o resultado dos testes. Se você criar uma tabela, coluna ou rota nova, o script **para e avisa** que falta a descrição em `scripts/docs-descricoes.js`.
2. Para desenhar de novo os diagramas, use a extensão do Mermaid no VS Code (ou o site mermaid.live) com os arquivos `.mmd`, e o Graphviz com os `.dot` (`dot -Tpng arquivo.dot -o saida.png`).
3. Para refazer o Word (precisa do Pandoc instalado), dentro desta pasta: `sh montar.sh`. O arquivo `colunas.lua` ajusta a largura das colunas das tabelas e `metadados.yaml` guarda o título. Ao abrir o `.docx` no Word, aceite atualizar os campos para o sumário aparecer.

As normas da sua instituição (ABNT, capa, folha de rosto) não estão aplicadas: use este material como base para os capítulos do trabalho.
