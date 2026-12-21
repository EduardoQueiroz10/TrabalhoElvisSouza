import SwiftUI
import DeviceActivity

@main
struct Relatorio: DeviceActivityReportExtension {
    var body: some DeviceActivityReportScene {
        RelatorioDias { linhas in RelatorioLista(linhas: linhas) }
    }
}

struct LinhaDia {
    let dia: Date
    let minutos: Int
}

struct RelatorioLista: View {
    let linhas: [LinhaDia]
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(linhas, id: \.dia) { linha in
                HStack {
                    Text(linha.dia, style: .date)
                    Spacer()
                    Text("\(linha.minutos) min")
                }
            }
        }
    }
}

struct RelatorioDias: DeviceActivityReportScene {
    let context: DeviceActivityReport.Context = .diasTasKids
    let content: ([LinhaDia]) -> RelatorioLista

    func makeConfiguration(representing data: DeviceActivityResults<DeviceActivityData>) async -> [LinhaDia] {
        var totais: [Date: TimeInterval] = [:]
        for await pessoa in data {
            for await segmento in pessoa.activitySegments {
                let dia = Calendar.current.startOfDay(for: segmento.dateInterval.start)
                totais[dia, default: 0] += segmento.totalActivityDuration
            }
        }
        return totais.keys.sorted().map { LinhaDia(dia: $0, minutos: Int((totais[$0] ?? 0) / 60)) }
    }
}
