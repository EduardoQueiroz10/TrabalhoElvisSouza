package br.com.taskids.tempo;

import android.app.Activity;
import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Intent;
import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.net.Uri;
import android.os.Bundle;
import android.os.Process;
import android.provider.Settings;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.ArrayAdapter;
import android.widget.TextView;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private EditText servidor, link;
    private TextView estado;
    private Button sincronizar;
    private Spinner periodo;

    private TextView legenda(String texto) {
        TextView v = new TextView(this);
        v.setText(texto);
        v.setTextSize(16);
        v.setPadding(0, 12, 0, 8);
        return v;
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        ScrollView scroll = new ScrollView(this);
        LinearLayout caixa = new LinearLayout(this);
        caixa.setOrientation(LinearLayout.VERTICAL);
        caixa.setPadding(24, 24, 24, 24);
        scroll.addView(caixa);
        setContentView(scroll);
        caixa.addView(legenda("TasKids Tempo · Android"));
        caixa.addView(legenda("Com o responsável, autorize o acesso ao uso do aparelho. O envio inclui apenas o total diário, sem nomes de aplicativos."));
        Button autorizar = new Button(this);
        autorizar.setText("Abrir acesso ao uso");
        autorizar.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)));
        caixa.addView(autorizar);
        caixa.addView(legenda("Endereço do servidor TasKids (HTTPS)"));
        servidor = new EditText(this);
        servidor.setSingleLine(true);
        servidor.setHint("https://seu-taskids.example");
        servidor.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        caixa.addView(servidor);
        caixa.addView(legenda("Link de acesso da criança, fornecido pelo responsável"));
        link = new EditText(this);
        link.setSingleLine(true);
        link.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        link.setHint("Cole o link de acesso");
        caixa.addView(link);
        caixa.addView(legenda("Período do histórico"));
        periodo = new Spinner(this);
        ArrayAdapter<String> opcoes = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item,
            new String[]{"7 dias", "30 dias"});
        opcoes.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        periodo.setAdapter(opcoes);
        caixa.addView(periodo);
        sincronizar = new Button(this);
        sincronizar.setText("Sincronizar histórico");
        sincronizar.setOnClickListener(v -> sincronizar());
        caixa.addView(sincronizar);
        caixa.addView(legenda("Localização ao vivo · compartilhe somente com o conhecimento da família."));
        Button iniciarLocal = new Button(this);
        iniciarLocal.setText("Iniciar GPS por até 1 hora");
        iniciarLocal.setOnClickListener(v -> iniciarGps());
        caixa.addView(iniciarLocal);
        Button pararLocal = new Button(this);
        pararLocal.setText("Parar compartilhamento GPS");
        pararLocal.setOnClickListener(v -> startService(new Intent(this, LocalizacaoService.class).setAction("parar")));
        caixa.addView(pararLocal);
        estado = legenda("A sincronização acontece quando você toca no botão.");
        caixa.addView(estado);
    }

    private void iniciarGps() {
        String base = servidor.getText().toString().trim().replaceAll("/+$", "");
        String token = Uri.parse(link.getText().toString().trim()).getQueryParameter("token");
        if (!base.startsWith("https://") || token == null || token.isEmpty()) {
            estado.setText("Informe o servidor HTTPS e o link da criança.");
            return;
        }
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.POST_NOTIFICATIONS}, 10);
            else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 10);
            estado.setText("Autorize a localização precisa e toque em Iniciar novamente.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 11);
            estado.setText("Autorize as notificações para ver o compartilhamento.");
            return;
        }
        try {
            startForegroundService(new Intent(this, LocalizacaoService.class).putExtra("base", base).putExtra("link", token));
            estado.setText("GPS iniciado. A notificação permite interromper.");
        } catch (Exception e) { estado.setText("Não foi possível iniciar o GPS."); }
    }

    private boolean permitido() {
        AppOpsManager ops = getSystemService(AppOpsManager.class);
        return ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getPackageName())
            == AppOpsManager.MODE_ALLOWED;
    }

    // Soma o tempo em primeiro plano com a tela interativa, dividido por dia local.
    private JSONArray totais(int quantidade) throws Exception {
        ZoneId zona = ZoneId.systemDefault();
        LocalDate hoje = LocalDate.now(zona);
        LocalDate primeiro = hoje.minusDays(quantidade - 1);
        long inicio = primeiro.atStartOfDay(zona).toInstant().toEpochMilli();
        long consulta = primeiro.minusDays(1).atStartOfDay(zona).toInstant().toEpochMilli();
        long agora = System.currentTimeMillis();
        Map<LocalDate, Long> dias = new LinkedHashMap<>();
        for (LocalDate d = primeiro; !d.isAfter(hoje); d = d.plusDays(1)) dias.put(d, 0L);
        UsageStatsManager uso = getSystemService(UsageStatsManager.class);
        UsageEvents eventos = uso.queryEvents(consulta, agora);
        if (eventos == null) throw new Exception("O Android não disponibilizou o histórico agora.");
        UsageEvents.Event e = new UsageEvents.Event();
        String pacote = null, classe = null;
        boolean tela = true, desbloqueado = true;
        long anterior = consulta;
        while (eventos.hasNextEvent()) {
            eventos.getNextEvent(e);
            long t = Math.min(agora, e.getTimeStamp());
            if (t < anterior) continue;
            if (pacote != null && tela && desbloqueado) distribuir(dias, Math.max(inicio, anterior), t, zona);
            int tipo = e.getEventType();
            if (tipo == UsageEvents.Event.ACTIVITY_RESUMED) {
                pacote = e.getPackageName();
                classe = e.getClassName();
            } else if (tipo == UsageEvents.Event.ACTIVITY_PAUSED
                && java.util.Objects.equals(pacote, e.getPackageName())
                && java.util.Objects.equals(classe, e.getClassName())) {
                pacote = null;
                classe = null;
            } else if (tipo == UsageEvents.Event.SCREEN_NON_INTERACTIVE) {
                tela = false;
            } else if (tipo == UsageEvents.Event.SCREEN_INTERACTIVE) {
                tela = true;
            } else if (tipo == UsageEvents.Event.KEYGUARD_SHOWN) {
                desbloqueado = false;
            } else if (tipo == UsageEvents.Event.KEYGUARD_HIDDEN) {
                desbloqueado = true;
            } else if (tipo == UsageEvents.Event.DEVICE_SHUTDOWN || tipo == UsageEvents.Event.DEVICE_STARTUP) {
                pacote = null;
                classe = null;
            }
            anterior = t;
        }
        if (pacote != null && tela && desbloqueado) distribuir(dias, Math.max(inicio, anterior), agora, zona);
        JSONArray resultado = new JSONArray();
        for (Map.Entry<LocalDate, Long> d : dias.entrySet()) {
            resultado.put(new JSONObject().put("dia", d.getKey().toString()).put("segundos", d.getValue() / 1000));
        }
        return resultado;
    }

    private static void distribuir(Map<LocalDate, Long> dias, long a, long b, ZoneId zona) {
        while (a < b) {
            LocalDate d = Instant.ofEpochMilli(a).atZone(zona).toLocalDate();
            long fim = Math.min(b, d.plusDays(1).atStartOfDay(zona).toInstant().toEpochMilli());
            if (dias.containsKey(d)) dias.put(d, dias.get(d) + fim - a);
            a = fim;
        }
    }

    private JSONObject postar(String base, String caminho, JSONObject corpo, String sessao) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(base + "/api" + caminho).openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        if (sessao != null) c.setRequestProperty("Authorization", "Bearer " + sessao);
        try {
            try (OutputStream out = c.getOutputStream()) { out.write(corpo.toString().getBytes(StandardCharsets.UTF_8)); }
            int status = c.getResponseCode();
            if (status < 200 || status >= 300) throw new Exception("O servidor respondeu " + status + ".");
            if (status == 204) return new JSONObject();
            StringBuilder s = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                String linha;
                while ((linha = r.readLine()) != null) s.append(linha);
            }
            return s.length() == 0 ? new JSONObject() : new JSONObject(s.toString());
        } finally { c.disconnect(); }
    }

    private void sincronizar() {
        if (!permitido()) { estado.setText("Autorize primeiro o acesso ao uso nas configurações."); return; }
        String base = servidor.getText().toString().trim().replaceAll("/+$", "");
        String token = Uri.parse(link.getText().toString().trim()).getQueryParameter("token");
        if (!base.startsWith("https://") || token == null || token.isEmpty()) {
            estado.setText("Informe o servidor HTTPS e um link de acesso válido.");
            return;
        }
        sincronizar.setEnabled(false);
        int quantidade = periodo.getSelectedItemPosition() == 0 ? 7 : 30;
        estado.setText("Sincronizando...");
        new Thread(() -> {
            String sessao = null;
            String mensagem;
            try {
                JSONArray dias = totais(quantidade);
                JSONObject login = postar(base, "/auth/acesso", new JSONObject().put("token", token), null);
                sessao = login.getString("token");
                if (!"crianca".equals(login.getJSONObject("usuario").getString("papel"))) throw new Exception("Use o link de uma criança.");
                android.content.SharedPreferences prefs = getSharedPreferences("tempo", MODE_PRIVATE);
                String aparelho = prefs.getString("id", null);
                if (aparelho == null) {
                    aparelho = UUID.randomUUID().toString();
                    prefs.edit().putString("id", aparelho).apply();
                }
                postar(base, "/tempo-uso/aparelho", new JSONObject().put("aparelho", aparelho).put("dias", dias), sessao);
                mensagem = quantidade + " dias enviados. Consulte Tempo de uso no painel dos responsáveis.";
            } catch (Exception e) {
                mensagem = "Não foi possível sincronizar. Confira a conexão, o link e o servidor. " + e.getMessage();
            } finally {
                if (sessao != null) {
                    try { postar(base, "/auth/logout", new JSONObject(), sessao); } catch (Exception ignored) {}
                }
            }
            String finalMensagem = mensagem;
            runOnUiThread(() -> {
                estado.setText(finalMensagem);
                sincronizar.setEnabled(true);
            });
        }).start();
    }
}
