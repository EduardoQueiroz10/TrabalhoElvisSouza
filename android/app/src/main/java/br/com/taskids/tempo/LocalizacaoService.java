package br.com.taskids.tempo;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class LocalizacaoService extends Service implements LocationListener {
    private final Handler tela = new Handler(Looper.getMainLooper());
    private final ExecutorService rede = Executors.newSingleThreadExecutor();
    private LocationManager gps;
    private String base, login, sessao;
    private volatile boolean encerrando;
    private long ultimoEnvio;

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        if ("parar".equals(intent.getAction())) { parar(); return START_NOT_STICKY; }
        if (base != null) return START_NOT_STICKY;
        base = intent.getStringExtra("base");
        String link = intent.getStringExtra("link");
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("local", "Compartilhamento de localização", NotificationManager.IMPORTANCE_LOW));
        Intent parar = new Intent(this, LocalizacaoService.class).setAction("parar");
        PendingIntent acao = PendingIntent.getService(this, 1, parar, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent abrir = PendingIntent.getActivity(this, 2, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "local")
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("TasKids: localização compartilhada")
            .setContentText("Toque em Parar para encerrar.")
            .setContentIntent(abrir).setOngoing(true)
            .addAction(new Notification.Action.Builder(null, "Parar", acao).build()).build();
        startForeground(41, n);
        gps = getSystemService(LocationManager.class);
        rede.execute(() -> {
            try {
                JSONObject conta = ApiTasKids.postar(base, "/auth/acesso", new JSONObject().put("token", link), null);
                login = conta.getString("token");
                if (!"crianca".equals(conta.getJSONObject("usuario").getString("papel"))) throw new Exception();
                sessao = ApiTasKids.postar(base, "/localizacao/iniciar", new JSONObject(), login).getString("sessao");
                tela.post(() -> {
                    if (encerrando) return;
                    try { gps.requestLocationUpdates(LocationManager.GPS_PROVIDER, 10_000, 0, this, Looper.getMainLooper()); }
                    catch (Exception e) { parar(); }
                });
            } catch (Exception e) { tela.post(this::parar); }
        });
        tela.postDelayed(this::parar, 60 * 60_000L);
        return START_NOT_STICKY;
    }

    @Override public void onLocationChanged(Location local) {
        if (encerrando || !local.hasAccuracy() || System.currentTimeMillis() - local.getTime() > 60_000) return;
        long agora = System.currentTimeMillis();
        if (agora - ultimoEnvio < 10_000) return;
        ultimoEnvio = agora;
        double lat = local.getLatitude(), lon = local.getLongitude(), precisao = local.getAccuracy();
        rede.execute(() -> {
            if (encerrando || sessao == null) return;
            try {
                ApiTasKids.postar(base, "/localizacao/ponto", new JSONObject().put("sessao", sessao)
                    .put("latitude", lat).put("longitude", lon).put("precisao", precisao), login);
            } catch (ApiTasKids.RespostaException e) {
                if (e.status == 409 || e.status == 401) tela.post(this::parar);
            } catch (Exception ignored) { }
        });
    }

    private void parar() {
        if (encerrando) return;
        encerrando = true;
        tela.removeCallbacksAndMessages(null);
        if (gps != null) try { gps.removeUpdates(this); } catch (Exception ignored) { }
        rede.execute(() -> {
            try {
                if (sessao != null) ApiTasKids.postar(base, "/localizacao/parar", new JSONObject().put("sessao", sessao), login);
            } catch (Exception ignored) { }
            try { if (login != null) ApiTasKids.postar(base, "/auth/logout", new JSONObject(), login); } catch (Exception ignored) { }
            tela.post(() -> { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); });
        });
    }

    @Override public void onDestroy() {
        tela.removeCallbacksAndMessages(null);
        if (gps != null) try { gps.removeUpdates(this); } catch (Exception ignored) { }
        rede.shutdown();
        super.onDestroy();
    }
}
