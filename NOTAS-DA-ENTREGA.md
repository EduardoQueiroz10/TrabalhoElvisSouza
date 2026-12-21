# Notas da entrega

Esta edição foi reconstruída a partir da versão full-stack 24 e dos arquivos disponíveis nos pacotes 25, 26 e 27, com as melhorias acumuladas da Raposinha.

## Interface infantil

- Filtros por situação para missões individuais, com contagens e suporte ao teclado.
- Barras de progresso com valores limitados ao intervalo válido.
- Grupos de missões permanecem visíveis separadamente.

## Verificação realizada

- Compilação do frontend com Vite.
- Sete testes selecionados do frontend.
- Inicialização do servidor com banco temporário em memória.
- Os 28 testes funcionais da Raposinha foram executados na etapa anterior.

A compatibilidade integral entre as versões ainda precisa de teste ponta a ponta. O pacote contém código-fonte e exclui dependências instaladas, arquivos de ambiente locais e bancos de dados.

## Executar

Na raiz, execute `npm run instalar` e depois `npm run dev`. Para a compilação, use `npm run build`.
