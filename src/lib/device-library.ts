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

export async function syncNativePlayback(track: { title: string; artist: string; coverUrl?: string }, playing: boolean) {
  await WsMediaStore.updatePlayback({
    title: track.title,
    artist: track.artist,
    playing,
    ...(track.coverUrl ? { coverUrl: track.coverUrl } : {}),
  });
}

export async function stopNativePlayback() {
  await WsMediaStore.stopPlayback();
}

export async function openAndroidSettings() {
  await WsMediaStore.openSettings();
}

export function onNativeMediaAction(listener: (action: "prev" | "toggle" | "next") => void) {
  return WsMediaStore.addListener("mediaAction", (event) => listener(event.action));
}
