import { get, set, del, createStore } from "idb-keyval";

export type Track = {
  id: string;
  title: string;
  filename?: string;
  artist: string;
  album: string;
  genre: string;
  folder: string;
  duration: number;
  addedAt: number;
  /** Content URI do MediaStore no Android; o arquivo nunca é copiado. */
  uri?: string;
  coverUrl?: string;
  cover?: Blob;
};

const store = typeof indexedDB !== "undefined" ? createStore("ws-music", "kv") : undefined;

export async function loadTracks(): Promise<Track[]> {
  if (!store) return [];
  return (await get<Track[]>("tracks", store)) ?? [];
}
export async function saveTracks(tracks: Track[]) {
  if (store) await set("tracks", tracks, store);
}
export async function saveFile(id: string, file: Blob) {
  if (store) await set(`file:${id}`, file, store);
}
export async function loadFile(id: string): Promise<Blob | undefined> {
  if (!store) return undefined;
  return get<Blob>(`file:${id}`, store);
}
export async function deleteFile(id: string) {
  if (store) await del(`file:${id}`, store);
}
export async function loadKey<T>(key: string, fallback: T): Promise<T> {
  if (!store) return fallback;
  return (await get<T>(key, store)) ?? fallback;
}
export async function saveKey<T>(key: string, value: T) {
  if (store) await set(key, value, store);
}

export async function readTrack(file: File): Promise<Track> {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? "";
  const parts = rel.split("/");
  const folder = parts.length > 1 ? (parts[parts.length - 2] ?? "Música") : "Música";
  const base = file.name.replace(/\.[^.]+$/, "");
  const track: Track = {
    id,
    title: base,
    filename: file.name,
    artist: "Artista desconhecido",
    album: "Álbum desconhecido",
    genre: "Desconhecido",
    folder,
    duration: 0,
    addedAt: Date.now(),
  };
  try {
    const { parseBlob } = await import("music-metadata");
    const meta = await parseBlob(file, { duration: true });
    const c = meta.common;
    if (c.title) track.title = c.title;
    if (c.artist) track.artist = c.artist;
    if (c.album) track.album = c.album;
    if (c.genres?.[0]) track.genre = c.genres[0];
    track.duration = meta.format.duration ?? 0;
    const pic = c.picture?.[0];
    if (pic) track.cover = new Blob([new Uint8Array(pic.data)], { type: pic.format });
  } catch {
    /* tags unreadable: keep filename */
  }
  return track;
}

export function formatTime(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type RepeatMode = "none" | "all" | "one";

/** Next index in the queue, or -1 when playback should stop. */
export function nextIndex(current: number, length: number, repeat: RepeatMode, manual: boolean): number {
  if (length === 0) return -1;
  if (repeat === "one" && !manual) return current;
  if (current + 1 < length) return current + 1;
  return repeat === "none" && !manual ? -1 : 0;
}
