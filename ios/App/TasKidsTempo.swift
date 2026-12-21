import SwiftUI
import FamilyControls
import DeviceActivity

@main
struct TasKidsTempo: App {
    var body: some Scene {
        WindowGroup { TelaTempo() }
    }
}

struct TelaTempo: View {
    @State private var autorizado = false
    @State private var mensagem = "Autorize para consultar o relatório neste aparelho."

    private var filtro: DeviceActivityFilter {
        let calendario = Calendar.current
        let hoje = calendario.startOfDay(for: Date())
        let inicio = calendario.date(byAdding: .day, value: -6, to: hoje)!
        let fim = calendario.date(byAdding: .day, value: 1, to: hoje)!
        return DeviceActivityFilter(segment: .daily(during: DateInterval(start: inicio, end: fim)))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Tempo de uso").font(.title)
                Text("Relatório diário do iPhone ou iPad, exibido no próprio aparelho.")
                Button("Autorizar com responsável") { autorizar() }
                Text(mensagem).font(.footnote)
                if autorizado {
                    DeviceActivityReport(.diasTasKids, filter: filtro)
                        .frame(minHeight: 360)
                }
                Divider()
                CompartilhamentoLocalizacao()
            }.padding()
        }
        .onAppear { atualizarEstado() }
    }

    private func atualizarEstado() {
        autorizado = AuthorizationCenter.shared.authorizationStatus == .approved
        if autorizado { mensagem = "A autorização está ativa." }
    }

    private func autorizar() {
        Task { @MainActor in
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .child)
                atualizarEstado()
                if !autorizado { mensagem = "A autorização ainda não foi concedida." }
            } catch {
                mensagem = "Não foi possível autorizar. Confira o Compartilhamento Familiar."
            }
        }
    }
}
