# Localização ao vivo

Qualquer membro da família (criança ou responsável) pode compartilhar a própria posição durante uma sessão de até 1 hora. As posições aparecem num mapa em tempo real. Não há consulta de geolocalização por IP e o servidor não mantém histórico de trajetos: só a última posição de cada sessão.

## Quem vê o quê

- **Responsável:** vê todos os membros da família. As crianças aparecem mesmo sem compartilhar, como "Sem compartilhamento".
- **Criança:** vê a si mesma e os responsáveis que estão compartilhando. Nunca vê a posição de outra criança.
- **Autorização:** a criança só inicia depois que um responsável autoriza em Meu perfil. O responsável compartilha a própria posição sem essa autorização. Revogar a autorização encerra e apaga as posições das crianças; a dos responsáveis continua.
- Um responsável pode encerrar o compartilhamento de uma criança; não encerra o de outro responsável.

## Pelo navegador (site)

1. Responsável: abra Localização. Criança: abra 📍 Onde estou.
2. Toque em Compartilhar minha localização e permita o acesso à localização no navegador.
3. Uma faixa verde aparece em todas as telas enquanto o compartilhamento estiver ligado, com o botão Parar.

O navegador só envia a posição com a página aberta e a tela ligada (o site pede ao aparelho para não apagar a tela). Exige HTTPS, ou localhost em testes. O envio vai no máximo a cada 5 segundos; parado no mesmo lugar, a última posição é repetida a cada 30 segundos para o mapa não marcar "desatualizado". Fechar a aba ou recarregar a página encerra o envio; a sessão expira sozinha.

## Aplicativos móveis (tela apagada)

Para continuar com a tela apagada, use os aplicativos (compilação em `docs/tempo-aparelho.md`). O telefone precisa alcançar o servidor HTTPS.

**Android:** abra TasKids Tempo no telefone da criança, informe a origem HTTPS e o link de acesso, toque em Iniciar GPS por até 1 hora e conceda localização precisa e notificações. A notificação permanente mostra o compartilhamento e oferece Parar.

**iPhone:** abra o projeto iOS no Xcode, configure a assinatura e instale. No aplicativo, informe a origem HTTPS e o link da criança, toque em Iniciar compartilhamento e autorize a localização durante o uso. Use Parar compartilhamento para encerrar.

## Tempo real e mapa

O site abre `GET /api/localizacao/ao-vivo`, um fluxo de eventos (SSE) lido com `fetch` e o cabeçalho Authorization. O servidor envia a lista de posições sempre que alguém começa, se move ou para, e a cada 15 s reavalia (marca "desatualizado" depois de 2 minutos sem posição). O fluxo é renovado a cada 5 minutos, o que reconfere sessão e membros. Se o fluxo cair, o site consulta `GET /api/localizacao` a cada 10 segundos até ele voltar. O fluxo é mantido em memória num único processo; com várias cópias do servidor, a atualização depende do pulso de 15 s.

O mapa é o Leaflet com imagens do OpenStreetMap. Ele acompanha quem se move e para de seguir quando a pessoa arrasta ou dá zoom; Centralizar volta a seguir.

## Privacidade

As imagens do mapa vêm de `tile.openstreetmap.org`. O OpenStreetMap recebe o IP de quem abre o mapa e a região mostrada, mas não nomes nem o ponto exato. O site informa só sua origem (sem caminho nem token). Em uso intenso, considere um provedor de mapas próprio, conforme a política de uso de tiles do OpenStreetMap.

Quando o encerramento não chega ao servidor, a sessão expira em até 1 hora e a posição é removida na limpeza periódica. Cópias de backup existentes seguem a política de retenção da hospedagem.
