import { toast } from "sonner";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { App } from "@capacitor/app";
import {
  deleteFile, loadFile, loadKey, loadTracks, nextIndex, saveKey, saveTracks,
  type RepeatMode, type Track,
} from "@/lib/library";
import {
  checkDeviceAudio, deviceSource, isAndroidDevice, onNativeMediaAction, openAndroidSettings,
  requestDeviceAudio, scanDeviceAudio, stopNativePlayback, syncNativePlayback, type AudioPermission,
} from "@/lib/device-library";

export type Playlist = { id: string; name: string; trackIds: string[] };

type Ctx = {
  tracks: Track[];
  covers: Record<string, string>;
  current: Track | undefined;
  playing: boolean;
  time: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  favorites: string[];
  recent: string[];
  playCounts: Record<string, number>;
  lastPlayed: Record<string, number>;
  playlists: Playlist[];
  queue: string[];
  loading: boolean;
  native: boolean;
  permission: AudioPermission;
  scanning: boolean;
  playList: (ids: string[], start?: number, shuffled?: boolean) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (t: number) => void;
  skip: (d: number) => void;
  setShuffle: (v: boolean) => void;
  cycleRepeat: () => void;
  toggleFavorite: (id: string) => void;
  createPlaylist: (name: string) => void;
  addToPlaylist: (pid: string, id: string) => void;
  removeTrack: (id: string) => void;
  importPlaylists: (lists: Playlist[]) => void;
  requestAccess: () => Promise<void>;
  scan: () => Promise<boolean>;
  openSettings: () => Promise<void>;
  eq: number[];
  setEq: (band: number, gain: number) => void;
  sleepAt: number | null;
  setSleep: (minutes: number | null) => void;
};

const PlayerCtx = createContext<Ctx | null>(null);
export const usePlayer = () => {
  const c = useContext(PlayerCtx);
  if (!c) throw new Error("usePlayer outside provider");
  return c;
};

function shuffled<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const left = b[i]; const right = b[j];
    if (left !== undefined && right !== undefined) { b[i] = right; b[j] = left; }
  }
  return b;
}

function trackCovers(tracks: Track[]) {
  const result: Record<string, string> = {};
  tracks.forEach((track) => {
    if (track.cover) result[track.id] = URL.createObjectURL(track.cover);
    else if (track.coverUrl) result[track.id] = deviceSource(track.coverUrl);
  });
  return result;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const filters = useRef<BiquadFilterNode[]>([]);
  const [eq, setEqState] = useState([0, 0, 0, 0, 0]);
  const urlRef = useRef<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffleState] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("none");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  const [lastPlayed, setLastPlayed] = useState<Record<string, number>>({});
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [native, setNative] = useState(false);
  const [permission, setPermission] = useState<AudioPermission>("checking");
  const [scanning, setScanning] = useState(false);
  const [sleepAt, setSleepAt] = useState<number | null>(null);

  const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const current = index >= 0 ? byId.get(queue[index] ?? "") : undefined;

  // Depois do X no card de mídia, não recriar a notificação ao pausar;
  // ela volta quando o usuário der play de novo no app.
  const closedFromNotification = useRef(false);

  // Sincroniza o card de mídia nativo (capa, progresso, coração). Chamado só
  // em eventos (troca de faixa, play/pause, favoritar, duração, seek/skip):
  // o Android extrapola a posição, então nada de sincronizar a cada segundo.
  const syncNativeNow = useCallback((positionSec?: number) => {
    if (!native || !current) return;
    if (closedFromNotification.current && !playing) return;
    if (playing) closedFromNotification.current = false;
    void syncNativePlayback(current, playing, {
      durationMs: Math.round((duration || current.duration || 0) * 1000),
      positionMs: Math.round((positionSec ?? audioRef.current?.currentTime ?? 0) * 1000),
      favorite: favorites.includes(current.id),
    }).catch(() => {});
  }, [native, current, playing, duration, favorites]);

  const scan = useCallback(async () => {
    if (!isAndroidDevice()) {
      toast("O escaneamento automático está disponível no app Android");
      return false;
    }
    setScanning(true);
    try {
      const scanned = await scanDeviceAudio();
      setTracks(scanned);
      setCovers(trackCovers(scanned));
      await saveTracks(scanned);
      setPermission("granted");
      return true;
    } catch {
      toast.error("Não foi possível acessar as músicas do aparelho");
      return false;
    } finally {
      setScanning(false);
    }
  }, []);

  const requestAccess = useCallback(async () => {
    setPermission("checking");
    try {
      const result = await requestDeviceAudio();
      setPermission(result.granted ? "granted" : "denied");
      if (result.granted) await scan();
    } catch {
      setPermission("denied");
      toast.error("Não foi possível pedir acesso às músicas");
    }
  }, [scan]);

  const openSettings = useCallback(async () => {
    try { await openAndroidSettings(); } catch { toast.error("Abra as configurações do Ws Music no Android"); }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const android = isAndroidDevice();
      setNative(android);
      const storedTracks = await loadTracks();
      if (!active) return;
      setTracks(storedTracks);
      setCovers(trackCovers(storedTracks));
      setFavorites(await loadKey<string[]>("favorites", []));
      setRecent(await loadKey<string[]>("recent", []));
      setPlayCounts(await loadKey<Record<string, number>>("play-counts", {}));
      setLastPlayed(await loadKey<Record<string, number>>("last-played", {}));
      setPlaylists(await loadKey<Playlist[]>("playlists", []));
      const st = await loadKey<{ queue: string[]; index: number } | null>("state", null);
      if (st) { setQueue(st.queue); setIndex(st.index); }
      if (android) {
        const result = await checkDeviceAudio();
        if (!active) return;
        setPermission(result.granted ? "granted" : "needed");
        if (result.granted) await scan();
      } else {
        setPermission("web");
      }
      if (active) setLoading(false);
      void navigator.storage?.persist?.();
    })().catch(() => { if (active) setLoading(false); toast.error("Não foi possível abrir a biblioteca neste aparelho"); });
    const a = new Audio();
    a.preload = "auto";
    audioRef.current = a;
    return () => { active = false; a.pause(); if (urlRef.current) URL.revokeObjectURL(urlRef.current); };
  }, [scan]);

  useEffect(() => { if (!loading) void saveKey("state", { queue, index }); }, [queue, index, loading]);

  useEffect(() => {
    if (!native || permission !== "granted") return;
    const listener = App.addListener("resume", () => { void scan(); });
    return () => { void listener.then((handle) => handle.remove()); };
  }, [native, permission, scan]);

  // Load the current track directly from MediaStore; no device file is copied.
  const loadedId = useRef<string | null>(null);
  const wantPlay = useRef(false);
  const countedPlay = useRef<string | null>(null);
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !current || loadedId.current === current.id) return;
    loadedId.current = current.id;
    setTime(0); setDuration(0);
    let cancelled = false;
    (async () => {
      if (current.uri) {
        a.src = deviceSource(current.uri);
      } else {
        const blob = await loadFile(current.id);
        if (!blob || cancelled) return;
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        a.src = urlRef.current;
      }
      if (wantPlay.current && !cancelled) await a.play().catch(() => toast("Toque em reproduzir para iniciar a música"));
    })().catch(() => toast.error("Não foi possível abrir esta música"));
    return () => { cancelled = true; };
  }, [current]);

  const goTo = useCallback((manual: boolean, dir: 1 | -1) => {
    const a = audioRef.current;
    if (dir === -1) {
      if (a && a.currentTime > 3) { a.currentTime = 0; syncNativeNow(0); return; }
      setIndex((i) => (i - 1 + queue.length) % Math.max(queue.length, 1));
      wantPlay.current = true;
      return;
    }
    const n = nextIndex(index, queue.length, repeat, manual);
    if (n === -1) { a?.pause(); return; }
    if (n === index && a) { countedPlay.current = null; a.currentTime = 0; syncNativeNow(0); void a.play(); return; }
    wantPlay.current = true;
    setIndex(n);
  }, [index, queue.length, repeat, syncNativeNow]);

  const next = useCallback(() => goTo(true, 1), [goTo]);
  const prev = useCallback(() => goTo(true, -1), [goTo]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setTime(a.currentTime);
    const onDur = () => setDuration(a.duration || 0);
    const onPlay = () => {
      setPlaying(true);
      const id = loadedId.current;
      if (!id) return;
      setRecent((r) => { const n = [id, ...r.filter((x) => x !== id)].slice(0, 100); void saveKey("recent", n); return n; });
      if (countedPlay.current !== id) {
        countedPlay.current = id;
        setPlayCounts((counts) => { const n = { ...counts, [id]: (counts[id] ?? 0) + 1 }; void saveKey("play-counts", n); return n; });
        setLastPlayed((dates) => { const n = { ...dates, [id]: Date.now() }; void saveKey("last-played", n); return n; });
      }
    };
    const onPause = () => setPlaying(false);
    const onEnd = () => { countedPlay.current = null; goTo(false, 1); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onDur);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onDur);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnd);
    };
  }, [goTo]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a || !current) return;
    wantPlay.current = true;
    void audioContext.current?.resume();
    if (a.paused) void a.play().catch(() => toast.error("Este formato de áudio não é suportado pelo aparelho")); else a.pause();
  }, [current]);

  const playList = useCallback((ids: string[], start = 0, sh = false) => {
    if (!ids.length) return;
    let q = ids;
    let i = start;
    if (sh) { q = shuffled(ids); i = 0; }
    setShuffleState(sh);
    wantPlay.current = true;
    void audioContext.current?.resume();
    if (loadedId.current === q[i]) { const a = audioRef.current; if (a) { a.currentTime = 0; countedPlay.current = null; syncNativeNow(0); void a.play().catch(() => {}); } }
    setQueue(q);
    setIndex(i);
  }, [syncNativeNow]);

  const seek = useCallback((t: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = t;
    syncNativeNow(t);
  }, [syncNativeNow]);
  const skip = useCallback((d: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, a.currentTime + d);
    syncNativeNow(a.currentTime);
  }, [syncNativeNow]);

  const setShuffle = useCallback((v: boolean) => {
    setShuffleState(v);
    setQueue((q) => {
      const cur = q[index];
      if (!cur) return q;
      const rest = q.filter((x) => x !== cur);
      const nq = v ? [cur, ...shuffled(rest)] : tracks.map((t) => t.id).filter((id) => q.includes(id));
      setIndex(nq.indexOf(cur));
      return nq;
    });
  }, [index, tracks]);

  const cycleRepeat = useCallback(() => setRepeat((r) => (r === "none" ? "all" : r === "all" ? "one" : "none")), []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((f) => {
      const n = f.includes(id) ? f.filter((x) => x !== id) : [id, ...f];
      void saveKey("favorites", n);
      return n;
    });
  }, []);

  const createPlaylist = useCallback((name: string) => {
    setPlaylists((p) => {
      void saveKey("playlist-backup", p);
      const n = [...p, { id: Date.now().toString(36), name, trackIds: [] }];
      void saveKey("playlists", n);
      return n;
    });
  }, []);

  const addToPlaylist = useCallback((pid: string, id: string) => {
    setPlaylists((p) => {
      void saveKey("playlist-backup", p);
      const n = p.map((x) => (x.id === pid && !x.trackIds.includes(id) ? { ...x, trackIds: [...x.trackIds, id] } : x));
      void saveKey("playlists", n);
      return n;
    });
  }, []);

  const removeTrack = useCallback((id: string) => {
    if (loadedId.current === id) { audioRef.current?.pause(); loadedId.current = null; }
    if (!isAndroidDevice()) void deleteFile(id);
    setFavorites((f) => { const n = f.filter((x) => x !== id); void saveKey("favorites", n); return n; });
    setRecent((r) => { const n = r.filter((x) => x !== id); void saveKey("recent", n); return n; });
    setPlaylists((lists) => { const n = lists.map((pl) => ({ ...pl, trackIds: pl.trackIds.filter((x) => x !== id) })); void saveKey("playlists", n); return n; });
    setTracks((prev) => {
      const all = prev.filter((t) => t.id !== id);
      void saveTracks(all);
      return all;
    });
  }, []);

  const importPlaylists = useCallback((lists: Playlist[]) => {
    setPlaylists((prev) => { const n = [...prev, ...lists]; void saveKey("playlists", n); return n; });
  }, []);

  const setEq = useCallback((band: number, gain: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (!audioContext.current) {
        const context = new AudioContext();
        audioContext.current = context;
        const source = context.createMediaElementSource(audio);
        const fs = [60, 250, 1000, 4000, 12000].map((hz) => {
          const filter = context.createBiquadFilter(); filter.type = "peaking"; filter.frequency.value = hz; filter.Q.value = 1; return filter;
        });
        filters.current = fs;
        let node: AudioNode = source;
        for (const filter of fs) { node.connect(filter); node = filter; }
        node.connect(context.destination);
      }
      void audioContext.current.resume();
      const filter = filters.current[band];
      if (filter) filter.gain.value = Math.max(-12, Math.min(12, gain));
      setEqState((prev) => prev.map((v, i) => i === band ? gain : v));
    } catch { toast.error("Equalizador indisponível neste aparelho"); }
  }, []);

  const setSleep = useCallback((m: number | null) => setSleepAt(m ? Date.now() + m * 60000 : null), []);
  useEffect(() => {
    if (!sleepAt) return;
    const t = setTimeout(() => { audioRef.current?.pause(); setSleepAt(null); }, sleepAt - Date.now());
    return () => clearTimeout(t);
  }, [sleepAt]);

  // Lock screen / media notification controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    const art = covers[current.id];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
      album: current.album,
      artwork: art ? [{ src: art, sizes: "512x512" }] : [{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }],
    });
    navigator.mediaSession.setActionHandler("play", () => { void audioContext.current?.resume(); void audioRef.current?.play(); });
    navigator.mediaSession.setActionHandler("pause", () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler("previoustrack", prev);
    navigator.mediaSession.setActionHandler("nexttrack", next);
    navigator.mediaSession.setActionHandler("seekbackward", () => skip(-10));
    navigator.mediaSession.setActionHandler("seekforward", () => skip(10));
    navigator.mediaSession.setActionHandler("seekto", (d) => { if (d.seekTime != null) seek(d.seekTime); });
  }, [current, covers, toggle, prev, next, skip, seek]);

  useEffect(() => {
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);

  // syncNativeNow muda ao trocar faixa, play/pause, favoritar e quando a
  // duração fica conhecida — exatamente os momentos de sincronizar o card.
  useEffect(() => {
    if (!native) return;
    if (current) syncNativeNow();
    else void stopNativePlayback().catch(() => {});
  }, [native, current, syncNativeNow]);

  useEffect(() => {
    if (!native) return;
    let remove: (() => void) | undefined;
    void onNativeMediaAction((action, positionMs) => {
      if (action === "prev") prev();
      if (action === "next") next();
      if (action === "toggle") toggle();
      if (action === "favorite" && current) toggleFavorite(current.id);
      if (action === "seek" && positionMs != null) seek(positionMs / 1000);
      if (action === "close") {
        // O serviço já encerrou a notificação; aqui só pausa sem recriá-la.
        closedFromNotification.current = true;
        wantPlay.current = false;
        audioRef.current?.pause();
      }
    }).then((handle) => { remove = () => { void handle.remove(); }; });
    return () => remove?.();
  }, [native, prev, next, toggle, current, toggleFavorite, seek]);

  // Browser media notification; Android uses the native foreground service above.
  useEffect(() => {
    if (native || !current || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      const opts: NotificationOptions & { actions?: { action: string; title: string }[] } = {
        body: current.artist,
        icon: covers[current.id] ?? "/icons/icon-192.png",
        badge: "/icons/notification-icon-96.png",
        tag: "ws-music-now-playing",
        silent: true,
        actions: [
          { action: "prev", title: "⏮ Anterior" },
          { action: "toggle", title: playing ? "⏸ Pausar" : "▶ Reproduzir" },
          { action: "next", title: "⏭ Próxima" },
        ],
      };
      void reg.showNotification(current.title, opts).catch(() => {});
    });
  }, [native, current, playing, covers]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "ws-media-action") return;
      if (event.data.action === "prev") prev();
      if (event.data.action === "next") next();
      if (event.data.action === "toggle") toggle();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [prev, next, toggle]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !duration || !isFinite(duration)) return;
    try { navigator.mediaSession.setPositionState({ duration, playbackRate: 1, position: Math.min(time, duration) }); } catch { /* optional browser support */ }
  }, [time, duration]);

  const value: Ctx = {
    tracks, covers, current, playing, time, duration: duration || current?.duration || 0, shuffle, repeat,
    favorites, recent, playCounts, lastPlayed, playlists, queue, loading, native, permission, scanning,
    playList, toggle, next, prev, seek, skip, setShuffle, cycleRepeat, toggleFavorite, createPlaylist,
    addToPlaylist, removeTrack, sleepAt, setSleep, importPlaylists, eq, setEq, requestAccess, scan, openSettings,
  };
  return <PlayerCtx.Provider value={value}>{children}</PlayerCtx.Provider>;
}
