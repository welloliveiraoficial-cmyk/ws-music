import { Capacitor } from "@capacitor/core";
import { WsMediaStore, type NativeTrack } from "@ws-music/media-store";

export type AudioPermission = "checking" | "needed" | "granted" | "denied" | "web";

export function isAndroidDevice() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function checkDeviceAudio() {
  return WsMediaStore.checkAudio();
}

export async function requestDeviceAudio() {
  return WsMediaStore.requestAudio();
}

export async function scanDeviceAudio(): Promise<NativeTrack[]> {
  const result = await WsMediaStore.scan();
  return result.tracks.map((track) => ({ ...track, genre: track.genre || "Outros" }));
}

export function deviceSource(uri: string) {
  return Capacitor.convertFileSrc(uri);
}

export type NativePlaybackState = {
  /** Duração total em ms, para a barra de progresso do card de mídia. */
  durationMs?: number;
  /** Posição atual em ms; o Android extrapola o progresso sozinho. */
  positionMs?: number;
  /** Coração cheio/vazio no card de mídia. */
  favorite?: boolean;
};

export async function syncNativePlayback(
  track: { title: string; artist: string; album?: string; coverUrl?: string },
  playing: boolean,
  state: NativePlaybackState = {},
) {
  await WsMediaStore.updatePlayback({
    title: track.title,
    artist: track.artist,
    playing,
    ...(track.album ? { album: track.album } : {}),
    ...(track.coverUrl ? { coverUrl: track.coverUrl } : {}),
    ...(state.durationMs != null ? { durationMs: state.durationMs } : {}),
    ...(state.positionMs != null ? { positionMs: state.positionMs } : {}),
    ...(state.favorite != null ? { favorite: state.favorite } : {}),
  });
}

export async function stopNativePlayback() {
  await WsMediaStore.stopPlayback();
}

export async function openAndroidSettings() {
  await WsMediaStore.openSettings();
}

export type NativeMediaAction = "prev" | "toggle" | "next" | "favorite" | "close" | "seek";

export function onNativeMediaAction(listener: (action: NativeMediaAction, positionMs?: number) => void) {
  return WsMediaStore.addListener("mediaAction", (event) => listener(event.action, event.positionMs));
}
