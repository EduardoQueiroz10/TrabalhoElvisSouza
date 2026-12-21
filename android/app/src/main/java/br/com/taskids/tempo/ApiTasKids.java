package br.com.taskids.tempo;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

final class ApiTasKids {
    static JSONObject postar(String base, String caminho, JSONObject corpo, String token) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(base + "/api" + caminho).openConnection();
        c.setRequestMethod("POST");
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
        try {
            try (OutputStream out = c.getOutputStream()) { out.write(corpo.toString().getBytes(StandardCharsets.UTF_8)); }
            int status = c.getResponseCode();
            if (status < 200 || status >= 300) throw new RespostaException(status);
            if (status == 204) return new JSONObject();
            StringBuilder s = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                String linha;
                while ((linha = r.readLine()) != null) s.append(linha);
            }
            return s.length() == 0 ? new JSONObject() : new JSONObject(s.toString());
        } finally { c.disconnect(); }
    }

    static class RespostaException extends Exception {
        final int status;
        RespostaException(int status) { super("Servidor: " + status); this.status = status; }
    }
}
