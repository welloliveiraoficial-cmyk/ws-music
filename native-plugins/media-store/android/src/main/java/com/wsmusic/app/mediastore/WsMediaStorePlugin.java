package com.wsmusic.app.mediastore;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;

import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(
    name = "WsMediaStore",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "legacyAudio", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class WsMediaStorePlugin extends Plugin {
    private String audioPermission() {
        return Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_AUDIO : Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private boolean hasAudioPermission() {
        return ContextCompat.checkSelfPermission(getContext(), audioPermission()) == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void checkAudio(PluginCall call) {
        call.resolve(new JSObject().put("granted", hasAudioPermission()));
    }

    @PluginMethod
    public void requestAudio(PluginCall call) {
        if (hasAudioPermission()) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        if (Build.VERSION.SDK_INT >= 33) {
            requestPermissionForAliases(new String[]{ "audio", "notifications" }, call, "audioPermissionCallback");
        } else {
            requestPermissionForAliases(new String[]{ "legacyAudio" }, call, "audioPermissionCallback");
        }
    }

    @PermissionCallback
    private void audioPermissionCallback(PluginCall call) {
        call.resolve(new JSObject().put("granted", hasAudioPermission()));
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (!hasAudioPermission()) {
            call.reject("Acesso às músicas não permitido");
            return;
        }
        getBridge().execute(() -> {
            JSArray tracks = new JSArray();
            String[] projection = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.DATE_ADDED,
                MediaStore.Audio.Media.DATA
            };
            String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0";
            try (Cursor cursor = getContext().getContentResolver().query(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                projection,
                selection,
                null,
                MediaStore.Audio.Media.DATE_ADDED + " DESC"
            )) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        long id = cursor.getLong(0);
                        String title = value(cursor, 1, "Sem título");
                        String filename = value(cursor, 2, title + ".audio");
                        String artist = cleanUnknown(value(cursor, 3, "Artista desconhecido"));
                        String album = cleanUnknown(value(cursor, 4, "Álbum desconhecido"));
                        long albumId = cursor.getLong(5);
                        double duration = cursor.getLong(6) / 1000.0;
                        long addedAt = cursor.getLong(7) * 1000L;
                        String path = value(cursor, 8, "");
                        Uri uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                        JSObject track = new JSObject();
                        track.put("id", Long.toString(id));
                        track.put("title", title);
                        track.put("filename", filename);
                        track.put("artist", artist);
                        track.put("album", album);
                        track.put("genre", readGenre(id));
                        track.put("folder", folderName(path));
                        track.put("duration", duration);
                        track.put("addedAt", addedAt);
                        track.put("uri", uri.toString());
                        if (albumId > 0) {
                            track.put("coverUrl", ContentUris.withAppendedId(Uri.parse("content://media/external/audio/albumart"), albumId).toString());
                        }
                        tracks.put(track);
                    }
                }
                call.resolve(new JSObject().put("tracks", tracks));
            } catch (Exception error) {
                call.reject("Não foi possível escanear as músicas", error);
            }
        });
    }

    private String value(Cursor cursor, int column, String fallback) {
        String value = cursor.getString(column);
        return value == null || value.trim().isEmpty() ? fallback : value;
    }

    private String cleanUnknown(String value) {
        return "<unknown>".equals(value) ? "Desconhecido" : value;
    }

    private String folderName(String path) {
        if (path == null || path.isEmpty()) return "Música";
        File parent = new File(path).getParentFile();
        return parent == null || parent.getName().isEmpty() ? "Música" : parent.getName();
    }

    private String readGenre(long audioId) {
        Uri uri = MediaStore.Audio.Genres.getContentUriForAudioId("external", (int) audioId);
        try (Cursor cursor = getContext().getContentResolver().query(uri, new String[]{ MediaStore.Audio.Genres.NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                String genre = cursor.getString(0);
                if (genre != null && !genre.trim().isEmpty()) return genre;
            }
        } catch (Exception ignored) {
            // Alguns aparelhos não expõem gêneros pelo MediaStore.
        }
        return "Outros";
    }

    @PluginMethod
    public void updatePlayback(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, WsMediaPlaybackService.class);
        intent.putExtra("title", call.getString("title", "Ws Music"));
        intent.putExtra("artist", call.getString("artist", ""));
        intent.putExtra("album", call.getString("album", ""));
        intent.putExtra("playing", call.getBoolean("playing", false));
        intent.putExtra("favorite", call.getBoolean("favorite", false));
        // Campos novos são opcionais: sem eles, o card só não mostra
        // progresso/favorito, sem quebrar chamadas antigas.
        Double durationMs = call.getDouble("durationMs", 0.0);
        Double positionMs = call.getDouble("positionMs", 0.0);
        intent.putExtra("durationMs", durationMs != null ? durationMs.longValue() : 0L);
        intent.putExtra("positionMs", positionMs != null ? positionMs.longValue() : 0L);
        intent.putExtra("coverUrl", call.getString("coverUrl"));
        ContextCompat.startForegroundService(context, intent);
        call.resolve();
    }

    @PluginMethod
    public void stopPlayback(PluginCall call) {
        getContext().stopService(new Intent(getContext(), WsMediaPlaybackService.class));
        call.resolve();
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.trim().isEmpty()) {
            call.reject("Endereço de atualização não informado");
            return;
        }
        Context context = getContext();
        // Android 8+: instalar APK exige autorização por app. Sem ela, abre a
        // tela de configuração para o usuário liberar e tocar em Atualizar de novo.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !context.getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + context.getPackageName())
            );
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settings);
            call.reject("Permita instalar atualizações pelo Ws Music e toque em Atualizar novamente");
            return;
        }
        getBridge().execute(() -> {
            HttpURLConnection connection = null;
            try {
                File dir = new File(context.getCacheDir(), "atualizacoes");
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new IllegalStateException("pasta de cache indisponível");
                }
                File apk = new File(dir, "Ws-Music.apk");
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(30_000);
                connection.setReadTimeout(60_000);
                connection.setInstanceFollowRedirects(true);
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new IllegalStateException("download respondeu " + status);
                }
                try (InputStream input = connection.getInputStream();
                     FileOutputStream output = new FileOutputStream(apk)) {
                    byte[] buffer = new byte[64 * 1024];
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        output.write(buffer, 0, read);
                    }
                }
                if (apk.length() == 0) {
                    throw new IllegalStateException("arquivo baixado vazio");
                }
                Uri apkUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".fileprovider",
                    apk
                );
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(apkUri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(install);
                call.resolve();
            } catch (Exception error) {
                call.reject("Não foi possível baixar a atualização. Verifique sua internet e tente de novo.", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    private final BroadcastReceiver mediaReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            JSObject event = new JSObject();
            event.put("action", intent.getStringExtra("action"));
            // A ação "seek" (arrastar a barra de progresso) traz a posição.
            if (intent.hasExtra("positionMs")) {
                event.put("positionMs", intent.getLongExtra("positionMs", 0));
            }
            notifyListeners("mediaAction", event);
        }
    };

    @Override
    public void load() {
        IntentFilter filter = new IntentFilter(WsMediaPlaybackService.MEDIA_ACTION);
        if (Build.VERSION.SDK_INT >= 33) {
            getContext().registerReceiver(mediaReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(mediaReceiver, filter);
        }
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(mediaReceiver);
    }
}
