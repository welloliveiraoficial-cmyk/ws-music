package com.wsmusic.app.mediastore;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.IBinder;

import androidx.core.app.NotificationCompat;

import java.io.InputStream;

public class WsMediaPlaybackService extends Service {
    public static final String MEDIA_ACTION = "com.wsmusic.app.mediastore.MEDIA_ACTION";
    private static final String CHANNEL_ID = "ws_music_playback";
    private static final int NOTIFICATION_ID = 41;
    private String title = "Ws Music";
    private String artist = "";
    private String coverUrl;
    private boolean playing;

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Reprodução de música", NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.hasExtra("title")) {
            title = intent.getStringExtra("title");
            artist = intent.getStringExtra("artist");
            coverUrl = intent.getStringExtra("coverUrl");
            playing = intent.getBooleanExtra("playing", false);
        }
        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    private Notification buildNotification() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openApp = PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ws_music)
            .setContentTitle(title)
            .setContentText(artist)
            .setContentIntent(openApp)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(playing)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .addAction(android.R.drawable.ic_media_previous, "Anterior", actionIntent("prev", 1))
            .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pausar" : "Reproduzir", actionIntent("toggle", 2))
            .addAction(android.R.drawable.ic_media_next, "Próxima", actionIntent("next", 3));
        Bitmap artwork = loadArtwork();
        if (artwork != null) builder.setLargeIcon(artwork);
        return builder.build();
    }

    private PendingIntent actionIntent(String action, int requestCode) {
        Intent intent = new Intent(MEDIA_ACTION);
        intent.setPackage(getPackageName());
        intent.putExtra("action", action);
        return PendingIntent.getBroadcast(this, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Bitmap loadArtwork() {
        if (coverUrl == null || coverUrl.isEmpty()) return null;
        try (InputStream input = getContentResolver().openInputStream(Uri.parse(coverUrl))) {
            return BitmapFactory.decodeStream(input);
        } catch (Exception ignored) {
            return null;
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
