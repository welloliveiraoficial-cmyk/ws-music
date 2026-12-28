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
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;

import java.io.InputStream;

/**
 * Serviço em primeiro plano com a notificação de mídia do Ws Music.
 *
 * Usa MediaSessionCompat + MediaStyle para o Android 13+ mostrar o card de
 * mídia completo (capa grande, título/artista, barra de progresso com tempos
 * e busca, botões de ação), igual aos players de música nativos. A
 * reprodução em si continua no WebView; este serviço só exibe os controles e
 * repassa as ações para o JS pelo broadcast MEDIA_ACTION.
 */
public class WsMediaPlaybackService extends Service {
    public static final String MEDIA_ACTION = "com.wsmusic.app.mediastore.MEDIA_ACTION";
    private static final String ACTION_CLOSE = "com.wsmusic.app.mediastore.CLOSE";
    private static final String CHANNEL_ID = "ws_music_playback";
    private static final int NOTIFICATION_ID = 41;

    private MediaSessionCompat session;
    private String title = "Ws Music";
    private String artist = "";
    private String album = "";
    private String coverUrl;
    private boolean playing;
    private boolean favorite;
    private long durationMs;
    private long positionMs;
    // Capa em cache: só recarrega quando a URL muda, para não decodificar a
    // imagem a cada sincronização (play/pause, favoritar, seek...).
    private String artworkCoverUrl;
    private Bitmap artwork;

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Reprodução de música", NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);

        session = new MediaSessionCompat(this, "WsMusicSession");
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                // O JS só conhece "toggle": só alterna se estiver pausado.
                if (!playing) sendAction("toggle", null);
            }

            @Override
            public void onPause() {
                if (playing) sendAction("toggle", null);
            }

            @Override
            public void onSkipToPrevious() {
                sendAction("prev", null);
            }

            @Override
            public void onSkipToNext() {
                sendAction("next", null);
            }

            @Override
            public void onSeekTo(long pos) {
                sendAction("seek", pos);
            }

            @Override
            public void onStop() {
                closePlayback();
            }
        });
        session.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_CLOSE.equals(intent.getAction())) {
            closePlayback();
            return START_NOT_STICKY;
        }
        if (intent != null && intent.hasExtra("title")) {
            title = intent.getStringExtra("title");
            artist = intent.getStringExtra("artist");
            album = intent.getStringExtra("album");
            coverUrl = intent.getStringExtra("coverUrl");
            playing = intent.getBooleanExtra("playing", false);
            favorite = intent.getBooleanExtra("favorite", false);
            durationMs = Math.max(0, intent.getLongExtra("durationMs", 0));
            positionMs = Math.max(0, intent.getLongExtra("positionMs", 0));
            if (durationMs > 0) positionMs = Math.min(positionMs, durationMs);
        }
        updateSession();
        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    /** Atualiza metadados e estado da sessão para o sistema desenhar o card. */
    private void updateSession() {
        MediaMetadataCompat.Builder metadata = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);
        Bitmap art = loadArtwork();
        if (art != null) {
            metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
            metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, art);
        }
        session.setMetadata(metadata.build());

        // Velocidade 1 tocando / 0 pausado: o sistema extrapola a posição a
        // partir de positionMs, então não precisa sincronizar a cada segundo.
        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(
                PlaybackStateCompat.ACTION_PLAY
                    | PlaybackStateCompat.ACTION_PAUSE
                    | PlaybackStateCompat.ACTION_PLAY_PAUSE
                    | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                    | PlaybackStateCompat.ACTION_SEEK_TO
                    | PlaybackStateCompat.ACTION_STOP
            )
            .setState(
                playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                positionMs,
                playing ? 1f : 0f
            )
            .build();
        session.setPlaybackState(state);
    }

    private Notification buildNotification() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openApp = PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ws_music)
            .setContentTitle(title)
            .setContentText(artist)
            .setSubText(album)
            .setContentIntent(openApp)
            .setDeleteIntent(closeIntent())
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(playing)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            // Ordem igual à referência: coração, anterior, play/pause,
            // próxima e fechar (X).
            .addAction(
                favorite ? R.drawable.ic_favorite : R.drawable.ic_favorite_border,
                favorite ? "Desfavoritar" : "Favoritar",
                actionIntent("favorite", 4)
            )
            .addAction(android.R.drawable.ic_media_previous, "Anterior", actionIntent("prev", 1))
            .addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pausar" : "Reproduzir",
                actionIntent("toggle", 2)
            )
            .addAction(android.R.drawable.ic_media_next, "Próxima", actionIntent("next", 3))
            .addAction(R.drawable.ic_close, "Fechar", closeIntent())
            .setStyle(new MediaStyle()
                .setMediaSession(session.getSessionToken())
                // Na forma compacta mostra anterior, play/pause e próxima.
                .setShowActionsInCompactView(1, 2, 3));
        Bitmap art = loadArtwork();
        if (art != null) builder.setLargeIcon(art);
        return builder.build();
    }

    /** Botão X / deslizar para dispensar: pausa no JS e encerra o serviço. */
    private void closePlayback() {
        sendAction("close", null);
        playing = false;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private PendingIntent closeIntent() {
        Intent intent = new Intent(this, WsMediaPlaybackService.class);
        intent.setAction(ACTION_CLOSE);
        return PendingIntent.getService(this, 5, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent actionIntent(String action, int requestCode) {
        Intent intent = new Intent(MEDIA_ACTION);
        intent.setPackage(getPackageName());
        intent.putExtra("action", action);
        return PendingIntent.getBroadcast(this, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void sendAction(String action, Long position) {
        Intent intent = new Intent(MEDIA_ACTION);
        intent.setPackage(getPackageName());
        intent.putExtra("action", action);
        if (position != null) intent.putExtra("positionMs", position.longValue());
        sendBroadcast(intent);
    }

    private Bitmap loadArtwork() {
        if (coverUrl == null || coverUrl.isEmpty()) {
            artwork = null;
            artworkCoverUrl = null;
            return null;
        }
        if (coverUrl.equals(artworkCoverUrl)) return artwork;
        artworkCoverUrl = coverUrl;
        artwork = null;
        try (InputStream input = getContentResolver().openInputStream(Uri.parse(coverUrl))) {
            Bitmap decoded = BitmapFactory.decodeStream(input);
            if (decoded != null) {
                // Limita o tamanho para a notificação não ficar pesada.
                int max = 512;
                int width = decoded.getWidth();
                int height = decoded.getHeight();
                if (width > max || height > max) {
                    float scale = Math.min((float) max / width, (float) max / height);
                    artwork = Bitmap.createScaledBitmap(
                        decoded,
                        Math.max(1, Math.round(width * scale)),
                        Math.max(1, Math.round(height * scale)),
                        true
                    );
                } else {
                    artwork = decoded;
                }
            }
        } catch (Exception ignored) {
            artwork = null;
        }
        return artwork;
    }

    @Override
    public void onDestroy() {
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
