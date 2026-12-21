
## Verificações de interface em navegador

Foram executadas no Chromium, com telas de computador e de celular (390 px de largura), usando o modo demonstração:

| Área | O que foi verificado |
| --- | --- |
| Cadastro e acesso | Cadastro mostrando o código de recuperação e os links; entrada pelo link; recuperação de senha com código novo e antigo recusado; sair e entrar de novo |
| Tarefas | Emoji sugerido pelo título; escolha obrigatória da criança; tarefa que se repete; foto-prova vista pelo responsável e apagada na decisão |
| Grupos | Criação com total de moedas; criança marcando as tarefas; moedas só depois da aprovação da última; negar uma tarefa segurando as moedas; aprovação do grupo de uma vez |
| Loja e moedas | Resgate com janela de confirmação; prêmio sumindo da loja; meta; ajuste e punição com o aviso 👎; extrato |
| PIN | Definir, trancar pelo botão 🔒, janela do PIN, PIN errado, remover o PIN usando a senha |
| Comunicação | Aviso para todas as crianças e "Entendi" visto pelo responsável; chat entre responsável e criança sem recarregar; link recusado; escrita das crianças pausada |
| Duas casas | Segundo link guardado, seletor de casa no topo, troca entre as casas e lista em Meu perfil |
| Voz | Escolha da voz feminina natural entre vozes simuladas e escolha manual lembrada nas outras telas |
| Mascote falando | Balança durante a leitura e para no fim; com quadros extras de boca e de olhos fechados, alterna as imagens, pisca sozinha e volta ao repouso (testado com a fala simulada e quadros provisórios) |
| Site instalável | Manifesto e *service worker* registrados |
| Celular | Telas da criança e do responsável em 390 px |

**Defeitos encontrados nessas verificações e corrigidos:**

| Defeito | Causa |
| --- | --- |
| O botão 🔒 não trancava a área dos pais | O botão chamava uma função com nome errado |
| PIN errado mandava a pessoa para o login | O servidor respondia 401 ("sem sessão"); passou a responder 403 |
| Aparecia o texto "null" na tela da criança | A lista com valores vazios foi entregue direto ao `replaceChildren` |
| Links de acesso apareciam como "[object HTMLDivElement]" após o cadastro | Mesma causa: lista entregue sem achatar |
| Cartões de recado flutuavam sobre as missões | O nome do contêiner (`#avisos`) já era usado pelas mensagens flutuantes |
| Selo de moedas sumia de várias missões | A lista passava o índice como segundo argumento da função da linha |
| Cartão de recado ficava espremido no celular | Faltava layout próprio para tela estreita |
| Remover uma criança com recompensa só dela dava erro no banco | Chave estrangeira sem tratamento; coberto por teste automatizado |

## O que ainda não foi testado

- Navegadores Safari (iPhone) e Firefox, e aparelhos Android reais.
- A leitura em voz alta com as vozes reais de cada aparelho (testada só com vozes simuladas) e a sincronia da boca da mascote com a voz real.
- Leitores de tela e navegação só pelo teclado.
- Desempenho com muitas famílias ao mesmo tempo.
- Uso por crianças e famílias reais.
