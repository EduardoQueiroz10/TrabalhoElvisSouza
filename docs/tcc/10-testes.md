# Testes

## Estratégia

Os testes têm três níveis, e este capítulo diz com clareza o que cada um cobre:

1. **Testes automatizados da API** (abaixo): sobem o servidor de verdade, com banco em memória, e fazem chamadas HTTP reais. Cobrem as regras de negócio, as permissões e o isolamento entre famílias. Rodam em segundos com `npm test`.
2. **Verificações de interface em navegador:** roteiros automatizados com o Chromium, executados durante o desenvolvimento (descritos abaixo). **Esses roteiros não fazem parte do repositório**; transformá-los em testes versionados é um dos trabalhos futuros.
3. **Teste com famílias reais:** o roteiro, a folha de registro e o questionário SUS estão em `docs/TESTE-COM-FAMILIAS.md`. **Ainda não foi aplicado.**
