# Tempo de uso do aparelho

## Android

O projeto em `android/` é um aplicativo complementar. Requer JDK 17, Android SDK 35 e Gradle 8.9. Abra a pasta no Android Studio ou execute `gradle :app:assembleDebug` dentro dela. O APK de desenvolvimento é gerado em `app/build/outputs/apk/debug/`.

1. Atualize o servidor TasKids e o site juntos. A API desta versão é 7.
2. Instale o aplicativo no telefone da criança.
3. Com o responsável presente, abra o acesso ao uso e autorize TasKids Tempo nas configurações do Android.
4. Informe a origem HTTPS do servidor (por exemplo, `https://taskids.exemplo`) e cole o link de acesso da criança gerado em Família.
5. Escolha 7 ou 30 dias e toque em Sincronizar histórico. No site, abra Tempo de uso e atualize a tabela.

A sincronização é manual. O aplicativo estima o tempo em primeiro plano com a tela interativa a partir dos eventos disponibilizados pelo Android. Histórico indisponível, múltiplas janelas e diferenças entre versões do sistema podem afetar a estimativa. A data é a do telefone. Para alinhar os dias, configure `FUSO_MINUTOS` no servidor conforme o fuso da família. Cada instalação tem um identificador local e reenvios atualizam os mesmos dias. Se uma criança usar vários aparelhos Android, a tabela soma seus totais.

## iPhone e iPad

O projeto `ios/` contém uma visualização local em SwiftUI com extensão Device Activity. Requer macOS, Xcode, XcodeGen e uma conta Apple Developer com a capacidade Family Controls. Em `ios/`, execute `xcodegen generate`, abra o projeto gerado e selecione a equipe de assinatura para os dois alvos. Para distribuição, solicite a capacidade à Apple para o aplicativo e a extensão.

A autorização infantil depende do Compartilhamento Familiar da Apple. A extensão mostra os dias no próprio aparelho. A Apple impede que a extensão envie os dados do relatório pela rede. O responsável pode transcrever o total diário em Tempo de uso > Registrar tempo do iPhone manualmente no site. A sincronização automática de dados do relatório iOS não está disponível nesta implementação.

## Planilha

Na área dos responsáveis, escolha 7 ou 30 dias e baixe o CSV. O arquivo separa Android, registro manual iOS e tempo do TasKids no navegador. O tempo do navegador pode estar incluído no total do aparelho, portanto as colunas não devem ser somadas.
