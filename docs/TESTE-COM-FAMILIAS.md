# Teste de usabilidade com famílias

Material para validar o TasKids com famílias de verdade e usar o resultado no TCC. Foi pensado para 3 a 5 famílias, cerca de 40 minutos cada.

> **Antes de começar, fale com o seu orientador.** Pesquisa com crianças costuma exigir consentimento dos responsáveis e assentimento da criança, e algumas instituições pedem aprovação de um comitê de ética. Isso varia de curso para curso. Os modelos abaixo são um ponto de partida, não um documento oficial.

## 1. Objetivo

Descobrir se pais e crianças conseguem usar o TasKids sozinhos, onde travam e se a criança gosta. Não é para provar que o sistema é perfeito: os problemas que aparecem viram "melhorias" no trabalho e mostram método.

## 2. Preparação

- **Dados fictícios.** Nada de nome, foto ou idade real da criança no sistema. Use nomes inventados.
- **Sistema limpo para cada família.** Com `npm run demo`, o painel do login tem o botão "Reiniciar os dados". Para o teste do cadastro, crie uma conta nova a cada família.
- **Aparelho.** Teste no celular da própria família, se possível (precisa de internet, ou rede local com o notebook ligado).
- **Quem observa.** Uma pessoa anota e não ajuda. Se for gravar tela ou voz, só com autorização por escrito.
- **Material.** Este roteiro impresso, o termo de consentimento, o questionário SUS e a folha de carinhas.

## 3. Roteiro (40 minutos)

1. **Conversa (5 min).** Explique que o teste é do sistema, não da família: "se algo for difícil, a culpa é do sistema". Peça para **pensar em voz alta**. Colher o consentimento.
2. **Tarefas do responsável (15 min).** Leia uma tarefa por vez, sem dizer onde clicar.
3. **Tarefas da criança (10 min).** A criança usa sozinha, o responsável só assiste.
4. **Questionários e conversa final (10 min).**

### Tarefas do responsável

| # | Peça para... | Dá certo quando... |
| --- | --- | --- |
| T1 | Criar uma conta e cadastrar um filho | Chega ao painel e guarda o código de recuperação |
| T2 | Criar uma tarefa só para um dos filhos | A tarefa aparece para a criança certa |
| T3 | Montar um grupo de tarefas (ex.: "Rotina da noite", com 3 tarefas) | O grupo aparece na lista de grupos, e o responsável entende que as moedas só saem no fim |
| T4 | Aprovar uma tarefa que a criança enviou | A criança recebe as moedas |
| T5 | Criar uma recompensa para o filho | Ela aparece na loja da criança |
| T6 | Descobrir quantas tarefas cada filho fez na semana | Acha o gráfico no Painel |
| T7 | Avisar o filho que você vai sair e volta em 2 horas | Envia o aviso pelo Painel e vê se ele foi lido |

### Tarefas da criança

| # | Peça para... | Dá certo quando... |
| --- | --- | --- |
| C1 | Entrar pelo link | Chega na tela de missões |
| C2 | Achar uma missão (ou as de um grupo) e dizer que terminou | A missão vai para "O responsável vai conferir" |
| C3 | Dizer quantas moedas tem | Aponta o saldo do topo |
| C4 | Escolher um prêmio como meta e pedir um prêmio | Pede o resgate sem ajuda |
| C5 | (Menores) Ouvir uma missão em voz alta | Aperta o botão 🔊 |
| C6 | Ler o recado do responsável e confirmar | Toca em "Entendi" |
| C7 | Mandar uma mensagem para a família na Conversa | A mensagem aparece para o responsável |

## 4. Folha de registro (uma por família)

Família nº ___ | Data ___ | Aparelho ___ | Idade da criança ___ | Observador ___

| Tarefa | Sozinho / com dica / não conseguiu | Tempo (min:seg) | Erros ou dúvidas | O que a pessoa disse |
| --- | --- | --- | --- | --- |
| T1 |  |  |  |  |
| T2 |  |  |  |  |
| T3 |  |  |  |  |
| T4 |  |  |  |  |
| T5 |  |  |  |  |
| T6 |  |  |  |  |
| T7 |  |  |  |  |
| C1 |  |  |  |  |
| C2 |  |  |  |  |
| C3 |  |  |  |  |
| C4 |  |  |  |  |
| C5 |  |  |  |  |
| C6 |  |  |  |  |
| C7 |  |  |  |  |

**Regra de ouro:** só dê dica depois de 1 minuto parado, e anote que houve dica. "Com dica" conta como dificuldade.

## 5. Questionário SUS (para o responsável)

O SUS (*System Usability Scale*, de John Brooke, 1996) é o questionário de usabilidade mais usado em trabalhos acadêmicos. Cada frase vai de **1 (discordo totalmente)** a **5 (concordo totalmente)**.

1. Acho que gostaria de usar este sistema com frequência.
2. Achei o sistema mais complicado do que precisava.
3. Achei o sistema fácil de usar.
4. Acho que precisaria da ajuda de uma pessoa de tecnologia para usar o sistema.
5. Achei que as funções do sistema estavam bem integradas.
6. Achei que o sistema tinha muita inconsistência.
7. Imagino que a maioria das pessoas aprenderia a usar este sistema rapidamente.
8. Achei o sistema atrapalhado de usar.
9. Senti-me confiante ao usar o sistema.
10. Precisei aprender muitas coisas antes de conseguir usar o sistema.

**Como calcular a nota (0 a 100):**

- Itens **ímpares** (1, 3, 5, 7, 9): resposta − 1.
- Itens **pares** (2, 4, 6, 8, 10): 5 − resposta.
- Some os 10 resultados e **multiplique por 2,5**.

Costuma-se tratar uma média acima de **68** como acima do esperado, mas com poucas famílias use isso como indício, não como prova. Calcule a nota de cada responsável e depois a média.

## 6. Para a criança: carinhas

Mostre as carinhas 😀 🙂 😐 🙁 😞 e peça para apontar, uma pergunta por vez:

1. Gostei de usar o TasKids.
2. Foi fácil encontrar as missões.
3. Quero usar de novo.

Depois, duas perguntas abertas, anotando as palavras dela: **"O que você mais gostou?"** e **"O que não gostou ou achou chato?"**

## 7. Conversa final com o responsável

1. O que ajudaria a sua família a usar isso todo dia?
2. Faltou alguma coisa? Sobrou alguma coisa?
3. Você deixaria seu filho usar sozinho? O que mudaria?
4. Alguma parte pareceu insegura ou invasiva (foto, dados, PIN)?
5. Pagaria ou indicaria? Por quê?

## 8. Como usar o resultado no TCC

- **Método:** quantas famílias, idades, duração, tarefas, instrumentos (SUS e carinhas) e os cuidados éticos.
- **Resultados:** a nota SUS de cada família e a média, quantas tarefas foram feitas sozinhas, onde mais travaram e as frases mais marcantes.
- **Melhorias feitas:** o que você mudou no sistema por causa do teste (isso mostra que o teste serviu).
- **Limitações:** poucas famílias não permitem generalizar; o teste foi curto e assistido.

Exemplo de tabela de resultados:

| Família | Idade da criança | Nota SUS | Tarefas sozinho (de 13) | Maior dificuldade |
| --- | --- | --- | --- | --- |
| 1 |  |  |  |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |
| **Média** | — |  |  | — |

## 9. Modelos de termo (adapte com o orientador)

### Termo de consentimento (para o responsável)

Eu, ______________________, responsável por ______________________ (criança), fui informado(a) de que o **TasKids** é um sistema criado como trabalho de conclusão de curso de ______________________, na instituição ______________________. Entendo que:

- participar é voluntário e posso desistir a qualquer momento, sem prejuízo;
- o teste dura cerca de 40 minutos e vou usar o sistema com **dados fictícios**;
- serão anotadas minhas respostas e observações sobre o uso, sem identificar nome, rosto ou voz, salvo se eu autorizar por escrito: ( ) autorizo gravar a tela ( ) não autorizo;
- os resultados serão usados só no trabalho acadêmico.

Contato: ______________________ (pesquisador) / ______________________ (orientador).

Local e data: ______________________  Assinatura: ______________________

### Termo de assentimento (para a criança, em linguagem simples)

Oi! Estamos testando um site que ajuda as crianças a fazer tarefas e ganhar moedas. Você vai usar o site e nós vamos olhar o que é fácil e o que é difícil. Você não vai ser avaliado: quem está sendo testado é o site. Se não quiser mais, é só falar, e tudo bem.

( ) Eu quero ajudar  ( ) Eu não quero ajudar

Nome: ______________________  Data: ____________
