import SwiftUI
import CoreLocation

@MainActor
final class LocalizacaoTasKids: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published var ativa = false
    @Published var mensagem = "Localização desligada."
    private let gps = CLLocationManager()
    private var aguardando = false
    private var base = ""
    private var link = ""
    private var login: String?
    private var sessao: String?
    private var expira: Date?
    private var ultimoEnvio = Date.distantPast
    private var enviando = false
    private var geracao = UUID()

    override init() {
        super.init()
        gps.delegate = self
        gps.desiredAccuracy = kCLLocationAccuracyBest
        gps.distanceFilter = 5
        gps.pausesLocationUpdatesAutomatically = false
    }

    func iniciar(servidor: String, acesso: String) {
        let endereco = servidor.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let token = URLComponents(string: acesso.trimmingCharacters(in: .whitespacesAndNewlines))?
            .queryItems?.first(where: { $0.name == "token" })?.value
        guard URL(string: endereco)?.scheme == "https", let token, !token.isEmpty else {
            mensagem = "Informe o servidor HTTPS e o link da criança."
            return
        }
        base = endereco
        link = token
        aguardando = true
        switch gps.authorizationStatus {
        case .notDetermined: gps.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse: conectar()
        default: aguardando = false; mensagem = "Autorize a localização nos Ajustes do iPhone."
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard aguardando else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: conectar()
        case .denied, .restricted: aguardando = false; mensagem = "Localização não autorizada."
        default: break
        }
    }

    private func postar(_ caminho: String, _ corpo: [String: Any], token: String? = nil, servidor: String) async throws -> [String: Any] {
        guard let url = URL(string: servidor + "/api" + caminho) else { throw URLError(.badURL) }
        var pedido = URLRequest(url: url)
        pedido.httpMethod = "POST"
        pedido.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { pedido.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        pedido.httpBody = try JSONSerialization.data(withJSONObject: corpo)
        let (dados, resposta) = try await URLSession.shared.data(for: pedido)
        guard let http = resposta as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
        return (try JSONSerialization.jsonObject(with: dados)) as? [String: Any] ?? [:]
    }

    private func conectar() {
        guard aguardando else { return }
        aguardando = false
        let atual = UUID()
        geracao = atual
        let servidor = base, acesso = link
        mensagem = "Iniciando compartilhamento..."
        ativa = true
        Task {
            do {
                let conta = try await postar("/auth/acesso", ["token": acesso], servidor: servidor)
                guard let token = conta["token"] as? String,
                      let usuario = conta["usuario"] as? [String: Any],
                      usuario["papel"] as? String == "crianca" else { throw URLError(.userAuthenticationRequired) }
                guard geracao == atual else { return }
                login = token
                let inicio = try await postar("/localizacao/iniciar", [:], token: token, servidor: servidor)
                guard let id = inicio["sessao"] as? String, let limite = inicio["expira"] as? Double else {
                    throw URLError(.badServerResponse)
                }
                guard geracao == atual else {
                    _ = try? await postar("/localizacao/parar", ["sessao": id], token: token, servidor: servidor)
                    return
                }
                sessao = id
                expira = Date(timeIntervalSince1970: limite / 1000)
                gps.allowsBackgroundLocationUpdates = true
                gps.showsBackgroundLocationIndicator = true
                gps.startUpdatingLocation()
                mensagem = "Compartilhando localização por até 1 hora."
            } catch {
                if geracao == atual { parar(); mensagem = "Não foi possível iniciar. Confira a conexão e o link." }
            }
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard ativa, let local = locations.last, local.horizontalAccuracy >= 0,
              abs(local.timestamp.timeIntervalSinceNow) < 60,
              let login, let sessao, let expira else { return }
        if Date() >= expira { parar(); return }
        guard !enviando, Date().timeIntervalSince(ultimoEnvio) >= 10 else { return }
        ultimoEnvio = Date()
        enviando = true
        let servidor = base
        Task {
            defer { enviando = false }
            do {
                _ = try await postar("/localizacao/ponto", ["sessao": sessao, "latitude": local.coordinate.latitude,
                    "longitude": local.coordinate.longitude, "precisao": local.horizontalAccuracy], token: login, servidor: servidor)
            } catch { mensagem = "Falha no envio. Verifique a conexão ou reinicie o compartilhamento." }
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        if ativa { mensagem = "Aguardando sinal de localização." }
    }

    func parar() {
        geracao = UUID()
        aguardando = false
        gps.stopUpdatingLocation()
        gps.allowsBackgroundLocationUpdates = false
        let token = login, id = sessao, servidor = base
        login = nil
        sessao = nil
        expira = nil
        ativa = false
        mensagem = "Localização desligada."
        if let token, let id {
            Task {
                _ = try? await postar("/localizacao/parar", ["sessao": id], token: token, servidor: servidor)
                _ = try? await postar("/auth/logout", [:], token: token, servidor: servidor)
            }
        }
    }
}

struct CompartilhamentoLocalizacao: View {
    @StateObject private var local = LocalizacaoTasKids()
    @State private var servidor = ""
    @State private var acesso = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Localização ao vivo").font(.title2)
            Text("Compartilhe com os responsáveis por até uma hora. Você pode parar a qualquer momento.")
            TextField("Servidor HTTPS", text: $servidor).textInputAutocapitalization(.never).autocorrectionDisabled()
            SecureField("Link de acesso da criança", text: $acesso)
            Button("Iniciar compartilhamento") { local.iniciar(servidor: servidor, acesso: acesso) }.disabled(local.ativa)
            Button("Parar compartilhamento") { local.parar() }.disabled(!local.ativa)
            Text(local.mensagem).font(.footnote)
        }
    }
}
