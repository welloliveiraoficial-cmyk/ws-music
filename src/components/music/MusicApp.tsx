import { useNavigate, useSearch } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { loadKey } from "@/lib/library";
import { parsePlaylistFile } from "@/lib/playlist-import";
import type { Playlist } from "./player";
import { Button } from "@/components/ui/button";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Menu, Sparkles, Search, Settings, ArrowUpDown, ListChecks, Shuffle, Play, Pause, MoreVertical, Heart, Music2,
  History, Plus, RotateCcw, FileInput, Folder, ScanSearch, ListMusic, X, Bell, Trash2, ShieldCheck, RefreshCw,
  SlidersVertical, AlarmClock, Volume2, Car, Clapperboard, Palette, LayoutGrid, ChevronRight, Headphones,
  Flame, Clock3, Video, MoreHorizontal, Disc3, SkipBack, SkipForward, Mail,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDate, type Track } from "@/lib/library";
import { automaticGenrePlaylists, mostPlayedTracks, rediscoverTracks } from "@/lib/library-insights";
import { usePlayer } from "./player";
import { Cover, Marquee, plural } from "./common";
import { FullPlayer } from "./FullPlayer";
import { UpdateBanner } from "./UpdateBanner";
const logo = "/icons/icon-192.png";

const TABS = ["Para você", "Faixas", "Playlists", "Pastas", "Álbuns", "Artistas", "Gêneros"] as const;
type Tab = (typeof TABS)[number];
type Sort = "data" | "titulo" | "artista";
type View = { title: string; ids: string[] } | null;

const AVATAR = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

function groupBy(tracks: Track[], key: (t: Track) => string) {
  const m = new Map<string, Track[]>();
  tracks.forEach((t) => { const k = key(t); m.set(k, [...(m.get(k) ?? []), t]); });
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}


// Componentes definidos fora do MusicApp: identidade estável entre renders.
// Se ficassem dentro, o React remontaria a lista inteira a cada atualização
// do player (tempo/play) e a animação de entrada reiniciaria (lista piscando).
function Splash() {
  return (
    <div role="status" aria-label="Abrindo o Ws Music" className="fixed inset-0 z-[80] flex flex-col items-center bg-app text-foreground">
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="animate-pop relative flex h-36 w-36 items-center justify-center">
          <div aria-hidden className="splash-ring absolute inset-0 rounded-full opacity-90 blur-[1px]" />
          <div aria-hidden className="absolute inset-[7px] rounded-full bg-[oklch(0.14_0.05_268)]" />
          <img src={logo} alt="Ws Music" className="relative h-24 w-24 rounded-full shadow-2xl" />
        </div>
        <p className="animate-rise mt-8 text-4xl font-extrabold tracking-tight" style={{ animationDelay: "120ms" }}>Ws Music</p>
        <p className="animate-rise mt-2 text-muted-foreground" style={{ animationDelay: "220ms" }}>Sua música, do seu jeito</p>
      </div>
      <div className="mb-16 h-1.5 w-56 overflow-hidden rounded-full bg-white/10">
        <div className="animate-splash-bar h-full w-1/3 rounded-full bg-pink-grad" />
      </div>
    </div>
  );
}

type TrackRowProps = {
  t: Track;
  list: string[];
  i: number;
  active: boolean;
  playing: boolean;
  selecting: boolean;
  selected: boolean;
  onPlay: (list: string[], i: number) => void;
  onToggleSelect: (id: string, on: boolean) => void;
  onMenu: (t: Track) => void;
};

const TrackRow = memo(function TrackRow({ t, list, i, active, playing, selecting, selected, onPlay, onToggleSelect, onMenu }: TrackRowProps) {
  return (
    <div style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} className={cn("animate-rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5", selecting && "grid-cols-[auto_auto_minmax(0,1fr)_auto]")}>
      {selecting && <Checkbox aria-label={`Selecionar ${t.title}`} checked={selected} onCheckedChange={(on) => onToggleSelect(t.id, Boolean(on))} />}
      <Button variant="music" size="free" onClick={() => onPlay(list, i)} aria-label={`Tocar ${t.title}`}><Cover id={t.id} className="h-14 w-14" /></Button>
      <Button variant="music" size="free" onClick={() => onPlay(list, i)} className="min-w-0 text-left">
        <p className={cn("flex items-center gap-2 truncate text-[17px]", active && "text-pink-brand font-semibold")}>{active && playing && <span aria-hidden className="flex h-4 items-end gap-[2px]">{[0,1,2].map((b) => <span key={b} className="eq-bar w-[3px] rounded-full bg-pink-grad" style={{ height: "100%", animationDelay: `${b * 0.18}s` }} />)}</span>}<span className="truncate">{t.title}</span></p>
        <p className="truncate text-sm text-muted-foreground">{t.artist} - {t.album}</p>
      </Button>
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">{formatDate(t.addedAt)}</span>
        <Button variant="music" size="free" aria-label="Mais opções" onClick={() => onMenu(t)} className="p-1.5 text-muted-foreground"><MoreVertical className="h-5 w-5" /></Button>
      </div>
    </div>
  );
});

function EmptyLibrary({ native, scanning, onScan }: { native: boolean; scanning: boolean; onScan: () => void }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <img src={logo} alt="" className="h-20 w-20 rounded-2xl" />
      <h1 className="mt-4 text-2xl font-bold">Ws Music</h1>
      <p className="mt-2 text-muted-foreground">Nenhuma música encontrada</p>
      <p className="mt-1 text-sm text-muted-foreground">{native ? "Toque em Escanear Música para atualizar a biblioteca do aparelho." : "Abra o APK do Ws Music no Android para acessar automaticamente as músicas do aparelho."}</p>
      {native && <Button variant="music" size="free" onClick={onScan} disabled={scanning} className="mt-6 flex items-center justify-center gap-2 rounded-full bg-foreground px-8 py-3 font-semibold text-background"><RefreshCw className={cn("h-5 w-5", scanning && "animate-spin")} /> Atualizar biblioteca</Button>}
    </div>
  );
}

function PlayBar({ list, onPlay }: { list: string[]; onPlay: (list: string[], start: number, shuffled?: boolean) => void }) {
  return (
    <div className="flex gap-3 px-4 pb-3">
      <Button variant="music" size="free" disabled={!list.length} onClick={() => onPlay(list, 0)} className="press flex items-center justify-center gap-2 rounded-full bg-secondary px-6 py-3 font-semibold"><Play className="h-5 w-5 fill-current text-pink-brand" /> Tocar ({list.length})</Button>
      <Button variant="music" size="free" disabled={!list.length} onClick={() => onPlay(list, 0, true)} className="press flex items-center justify-center gap-2 rounded-full bg-secondary px-6 py-3 font-semibold"><Shuffle className="h-5 w-5 text-violet-400" /> Aleatório</Button>
    </div>
  );
}

export function MusicApp() {
  const p = usePlayer();
  const params = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const tab = TABS.find((t) => t === params.tab) ?? "Faixas";
  const sort: Sort = params.sort === "titulo" || params.sort === "artista" ? params.sort : "data";
  const setTab = (tab: Tab) => { setSelecting(false); void navigate({ to: ".", search: (prev) => ({ ...prev, tab }) }); };
  const setSort = (sort: Sort) => { void navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, sort }) }); };
  const [full, setFull] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(Boolean(params.q));
  const search = searchOpen ? params.q : null;
  const setSearch = (q: string | null) => {
    setSearchOpen(q !== null);
    void navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, q: q ?? "" }) });
  };
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [newListOpen, setNewListOpen] = useState(false);
  const [listName, setListName] = useState("");
  const playlistFileRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [section, setSection] = useState<"musica" | "video" | "mais">("musica");
  const [splash, setSplash] = useState(true);
  const [panel, setPanel] = useState<"eq" | "timer" | "boost" | "driving" | "theme" | "widget" | "video-audio" | "settings" | null>(null);
  const [accent, setAccent] = useState(() => { try { return localStorage.getItem("ws-music:tema") ?? "rosa"; } catch { return "rosa"; } });
  useEffect(() => { const t = setTimeout(() => setSplash(false), 1700); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const cores: Record<string, [string, string]> = {
      rosa: ["oklch(0.65 0.26 350)", "oklch(0.55 0.24 300)"],
      azul: ["oklch(0.65 0.19 255)", "oklch(0.55 0.22 262)"],
      verde: ["oklch(0.72 0.19 160)", "oklch(0.6 0.16 200)"],
      laranja: ["oklch(0.72 0.19 55)", "oklch(0.62 0.24 25)"],
    };
    const [pink, violet] = cores[accent] ?? cores['rosa']!;
    document.documentElement.style.setProperty("--pink", pink);
    document.documentElement.style.setProperty("--violet", violet);
    try { localStorage.setItem("ws-music:tema", accent); } catch { /* sem armazenamento */ }
  }, [accent]);
  const [addTo, setAddTo] = useState<string | null>(null);
  const [trackMenu, setTrackMenu] = useState<Track | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const el = tabRefs.current[tab];
    const parent = el?.parentElement;
    if (el && parent) parent.scrollTo({ left: el.offsetLeft - parent.offsetLeft - (parent.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [tab]);

  const sorted = useMemo(() => {
    const t = [...p.tracks];
    if (sort === "data") t.sort((a, b) => b.addedAt - a.addedAt);
    if (sort === "titulo") t.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "artista") t.sort((a, b) => a.artist.localeCompare(b.artist));
    return t;
  }, [p.tracks, sort]);
  const ids = useMemo(() => sorted.map((t) => t.id), [sorted]);
  const byId = useMemo(() => new Map(p.tracks.map((t) => [t.id, t])), [p.tracks]);
  const playTrack = useCallback((list: string[], i: number) => { p.playList(list, i); }, [p.playList]);
  const toggleSelect = useCallback((id: string, on: boolean) => setSelected((prev) => on ? [...prev, id] : prev.filter((x) => x !== id)), []);
  const openTrackMenu = useCallback((t: Track) => setTrackMenu(t), []);
  const scanLibrary = useCallback(() => { void p.scan(); }, [p.scan]);
  const rowProps = { selecting, onPlay: playTrack, onToggleSelect: toggleSelect, onMenu: openTrackMenu };

  const askNotifications = async () => {
    if (typeof Notification === "undefined") { toast("Seu navegador não suporta notificações"); return; }
    const r = await Notification.requestPermission();
    toast(r === "granted" ? "Notificações ativadas" : "Notificações não permitidas");
  };

  const cycleSort = () => {
    const n: Sort = sort === "data" ? "titulo" : sort === "titulo" ? "artista" : "data";
    setSort(n);
    toast(`Ordenar por ${n === "data" ? "data" : n === "titulo" ? "título" : "artista"}`);
  };

  const mostPlayed = mostPlayedTracks(p.tracks, p.playCounts);
  const rediscover = rediscoverTracks(p.tracks, p.recent, p.lastPlayed);
  const genreLists = automaticGenrePlaylists(p.tracks);
  const special = [
    { name: "Favorito", ids: p.favorites.filter((id) => byId.has(id)), icon: Heart, grad: "linear-gradient(135deg, oklch(0.55 0.2 15), oklch(0.62 0.24 350))" },
    { name: "Adicionados recentes", ids: [...p.tracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 50).map((t) => t.id), icon: Plus, grad: "linear-gradient(135deg, oklch(0.55 0.14 220), oklch(0.65 0.15 175))" },
    { name: "Tocadas recentemente", ids: p.recent.filter((id) => byId.has(id)), icon: Clock3, grad: "linear-gradient(135deg, oklch(0.5 0.16 255), oklch(0.62 0.14 220))" },
    { name: "Mais tocadas", ids: mostPlayed.map((t) => t.id), icon: Flame, grad: "linear-gradient(135deg, oklch(0.6 0.18 45), oklch(0.55 0.2 25))" },
  ];

  const renderTab = () => {
    if (!p.tracks.length && tab === "Para você") return <EmptyLibrary native={p.native} scanning={p.scanning} onScan={scanLibrary} />;
    switch (tab) {
      case "Para você":
        return (
          <div className="px-4 pt-2">
            {[
              { title: "Mais tocadas", list: mostPlayed, empty: "Suas músicas mais ouvidas aparecem aqui." },
              { title: "Redescubra", list: rediscover, empty: "Você já ouviu toda a sua biblioteca recentemente." },
            ].map((section) => (
              <section key={section.title} className="mb-6">
                <h3 className="text-lg font-bold">{section.title}</h3>
                {!section.list.length && <p className="mt-3 text-sm text-muted-foreground">{section.empty}</p>}
                <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4">
                  {section.list.slice(0, 12).map((track, i, arr) => (
                    <Button variant="music" size="free" key={track.id} onClick={() => p.playList(arr.map((t) => t.id), i)} className="w-32 shrink-0 text-left">
                      <Cover id={track.id} className="h-32 w-32" />
                      <p className="mt-2 truncate text-sm">{track.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{section.title === "Mais tocadas" ? `${p.playCounts[track.id] ?? 0} reproduções` : track.artist}</p>
                    </Button>
                  ))}
                </div>
              </section>
            ))}
            <h3 className="mt-2 text-lg font-bold">Mix para você</h3>
            <Button variant="music" size="free" onClick={() => p.playList(ids, 0, true)} className="mt-3 flex w-full items-center gap-4 rounded-2xl bg-brand p-4 text-left">
              <Shuffle className="h-10 w-10" />
              <div><p className="font-bold">Mix aleatório</p><p className="text-sm text-foreground/80">{plural(ids.length, "música", "músicas")}</p></div>
            </Button>
          </div>
        );
      case "Faixas":
        return (
          <>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-xl text-foreground/90">{plural(sorted.length, "Música", "Músicas")}</span>
              <div className="flex gap-4">
                <Button variant="music" size="free" aria-label="Ordenar" onClick={cycleSort}><ArrowUpDown className="h-6 w-6" /></Button>
                <Button variant="music" size="free" aria-label="Selecionar" aria-pressed={selecting} onClick={() => { setSelecting(!selecting); setSelected([]); }}><ListChecks className="h-6 w-6" /></Button>
              </div>
            </div>
            {selecting && <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Checkbox aria-label="Selecionar todas" checked={selected.length === ids.length && ids.length > 0} onCheckedChange={(on) => setSelected(on ? ids : [])} />
              <span className="flex-1 text-sm text-muted-foreground">{selected.length} selecionadas</span>
              <Button variant="music" size="free" aria-label="Favoritar selecionadas" disabled={!selected.length} onClick={() => { selected.filter((id) => !p.favorites.includes(id)).forEach(p.toggleFavorite); setSelecting(false); }}><Heart className="h-5 w-5" /></Button>
              <Button variant="music" size="free" aria-label="Tocar selecionadas" disabled={!selected.length} onClick={() => { p.playList(selected); setSelecting(false); }}><Play className="h-5 w-5" /></Button>
            </div>}
            <PlayBar list={ids} onPlay={p.playList} />
            {!sorted.length && <EmptyLibrary native={p.native} scanning={p.scanning} onScan={scanLibrary} />}
            {sorted.map((t, i) => <TrackRow key={t.id} t={t} list={ids} i={i} active={p.current?.id === t.id} playing={p.playing} selected={selected.includes(t.id)} {...rowProps} />)}
          </>
        );
      case "Playlists":
        return (
          <div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-xl">{plural(special.length + genreLists.length + p.playlists.length, "Lista de reprodução", "Listas de reprodução")}</span>
              <Button variant="music" size="free" aria-label="Criar lista" onClick={newPlaylist}><Plus className="h-6 w-6" /></Button>
            </div>
            <div className="grid grid-cols-2 gap-3 px-4">
              {special.map((s, i) => (
                <Button variant="music" size="free" key={s.name} onClick={() => setView({ title: s.name, ids: s.ids })} style={{ background: s.grad, animationDelay: `${i * 70}ms` }} className="press animate-rise relative h-28 overflow-hidden rounded-2xl p-4 text-left shadow-lg">
                  <s.icon aria-hidden className="absolute -right-3 -bottom-4 h-24 w-24 rotate-12 text-white/25" />
                  <p className="relative truncate text-lg font-bold">{s.name}</p>
                  <p className="relative text-sm text-white/85">{plural(s.ids.length, "Música", "Músicas")}</p>
                </Button>
              ))}
            </div>
            {genreLists.map((genre, i) => (
              <Button variant="music" size="free" key={genre.name} onClick={() => setView({ title: genre.name, ids: genre.ids })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className={cn("flex h-14 w-14 items-center justify-center rounded-xl", AVATAR[i % AVATAR.length])}><Music2 className="h-7 w-7" /></div>
                <div className="min-w-0"><p className="truncate text-[17px]">{genre.name}</p><p className="text-sm text-muted-foreground">{plural(genre.ids.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            <div className="flex items-center justify-between px-4 pt-7 pb-2">
              <p className="text-xl font-bold">Minha playlist</p>
              <div className="flex items-center gap-5 text-muted-foreground">
                <Button variant="music" size="free" aria-label="Importar playlist" onClick={() => playlistFileRef.current?.click()}><Mail className="h-6 w-6" /></Button>
                <Button variant="music" size="free" aria-label="Criar playlist" onClick={newPlaylist}><Plus className="h-6 w-6" /></Button>
              </div>
            </div>
            {p.playlists.map((pl) => (
              <Button variant="music" size="free" key={pl.id} onClick={() => setView({ title: pl.name, ids: pl.trackIds })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <Cover id={pl.trackIds[0]} className="h-14 w-14" />
                <div className="min-w-0"><p className="truncate text-[17px]">{pl.name}</p><p className="text-sm text-muted-foreground">{plural(pl.trackIds.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            <Button variant="music" size="free" onClick={newPlaylist} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary"><Plus className="h-7 w-7 text-primary" /></div>
              <span className="text-[17px]">Criar Playlist</span>
            </Button>
            <div className="flex flex-col items-center gap-3 px-10 py-6">
              <Button variant="music" size="free" onClick={() => { void loadKey<Playlist[] | null>("playlist-backup", null).then((lists) => { if (lists?.length) { p.importPlaylists(lists); toast("Playlists restauradas"); } else toast("Nenhum backup encontrado"); }); }} className="flex w-full items-center justify-center gap-2 rounded-full bg-secondary px-3 py-3.5 text-center text-sm font-semibold"><RotateCcw className="h-5 w-5 text-primary" /> Restaurar lista de reprodução</Button>
              <Button variant="music" size="free" onClick={() => playlistFileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-full bg-secondary px-3 py-3.5 text-center text-sm font-semibold"><FileInput className="h-5 w-5 text-primary" /> Importar lista de reprodução</Button>
            </div>
          </div>
        );
      case "Pastas":
        return (
          <div>
            <p className="px-4 py-4 text-xl">{plural(groupBy(p.tracks, (t) => t.folder).length, "Pasta", "Pastas")}</p>
            {groupBy(p.tracks, (t) => t.folder).map(([name, list]) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} className="flex w-full items-center gap-4 px-4 py-3 text-left">
                <Folder className="h-12 w-12 fill-folder text-folder" />
                <div className="min-w-0"><p className="truncate text-[17px]">{name}</p><p className="text-sm text-muted-foreground">{plural(list.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            <div className="flex justify-center py-6">
              <Button variant="music" size="free" disabled={p.scanning} onClick={() => { void p.scan().then((ok) => { if (ok) toast("Biblioteca atualizada"); }); }} className="flex items-center gap-2 rounded-full bg-foreground px-8 py-3 font-semibold text-background"><ScanSearch className={cn("h-5 w-5", p.scanning && "animate-spin")} /> {p.scanning ? "Escaneando…" : "Escanear Música"}</Button>
            </div>
          </div>
        );
      case "Álbuns":
        return (
          <div>
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-xl">{plural(groupBy(p.tracks, (t) => t.album).length, "Álbum", "Álbuns")}</p>
              <div className="flex gap-5 text-muted-foreground"><LayoutGrid className="h-6 w-6" /><ArrowUpDown className="h-6 w-6" /></div>
            </div>
            {groupBy(p.tracks, (t) => t.album).map(([name, list], i) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }} className="animate-rise flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className="relative shrink-0 pr-4">
                  <div aria-hidden className="absolute top-1/2 right-0 h-12 w-12 -translate-y-1/2 rounded-full bg-vinyl shadow-lg ring-1 ring-white/10" />
                  <Cover id={list[0]?.id} rounded="rounded-lg" className="relative h-14 w-14 shadow-xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-medium">{name}</p>
                  <p className="truncate text-sm text-muted-foreground">{plural(list.length, "Música", "Músicas")} | {list[0]?.artist}</p>
                </div>
                <MoreVertical className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Button>
            ))}
          </div>
        );
      case "Artistas":
        return (
          <div>
            <div className="flex items-center justify-between px-4 py-4">
              <p className="text-xl">{plural(groupBy(p.tracks, (t) => t.artist).length, "Artista", "Artistas")}</p>
              <div className="flex gap-5 text-muted-foreground"><LayoutGrid className="h-6 w-6" /><ArrowUpDown className="h-6 w-6" /></div>
            </div>
            {groupBy(p.tracks, (t) => t.artist).map(([name, list], i) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-xl font-bold" style={{ color: ["oklch(0.7 0.2 300)","oklch(0.8 0.16 85)","oklch(0.72 0.15 220)","oklch(0.75 0.18 150)","oklch(0.7 0.22 350)"][i % 5] }}>{name.charAt(0).toUpperCase()}</div>
                <div className="min-w-0"><p className="truncate text-[17px]">{name}</p>
                  <p className="text-sm text-muted-foreground">{plural(new Set(list.map((t) => t.album)).size, "álbum", "álbuns")} | {plural(list.length, "música", "músicas")}</p></div>
              </Button>
            ))}
          </div>
        );
      case "Gêneros":
        return (
          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            {groupBy(p.tracks, (t) => t.genre).map(([name, list], i) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} className={cn("h-24 rounded-2xl p-4 text-left", AVATAR[i % AVATAR.length])}>
                <p className="truncate text-lg font-bold">{name}</p>
                <p className="text-sm text-foreground/80">{plural(list.length, "música", "músicas")}</p>
              </Button>
            ))}
          </div>
        );
    }
  };

  function newPlaylist() {
    setNewListOpen(true); setListName("");
  }


  const ouvirSegundos = p.tracks.reduce((acc, t) => acc + (p.playCounts[t.id] ?? 0) * (t.duration || 0), 0);
  const ouvirTexto = ouvirSegundos >= 3600
    ? `${Math.floor(ouvirSegundos / 3600)}h ${Math.floor((ouvirSegundos % 3600) / 60)}min`
    : `${Math.floor(ouvirSegundos / 60)}min`;

  const menuItems = [
    { label: "Temas", icon: Palette, fn: () => setPanel("theme") },
    { label: "Widget", icon: LayoutGrid, fn: () => setPanel("widget") },
    { label: "Equalizador", icon: SlidersVertical, fn: () => setPanel("eq") },
    { label: "Amplificador de Volume", icon: Volume2, fn: () => setPanel("boost") },
    { label: "Temporizador", icon: AlarmClock, fn: () => setPanel("timer") },
    { label: "Modo de condução", icon: Car, fn: () => setPanel("driving") },
    { label: "Configurações", icon: Settings, fn: () => setPanel("settings") },
  ];

  const renderMais = () => (
    <div className="px-4 pt-3">
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Equalizador", sub: "Ajuste as frequências", icon: SlidersVertical, cor: "text-violet-400", fn: () => setPanel("eq") },
          { label: "Temporizador", sub: p.sleepAt ? "Ativado" : "OFF", icon: AlarmClock, cor: "text-sky-400", fn: () => setPanel("timer") },
          { label: "Amplificador de Volume", sub: "Realce o som", icon: Volume2, cor: "text-amber-400", fn: () => setPanel("boost") },
          { label: "Modo de condução", sub: "Mantenha o foco", icon: Car, cor: "text-teal-300", fn: () => setPanel("driving") },
        ].map((c, i) => (
          <Button variant="music" size="free" key={c.label} onClick={c.fn} style={{ animationDelay: `${i * 60}ms` }} className="press animate-rise rounded-2xl bg-card/80 p-4 text-left shadow-lg">
            <c.icon className={cn("h-7 w-7", c.cor)} />
            <p className="mt-3 font-bold">{c.label}</p>
            <p className="truncate text-sm text-muted-foreground">{c.sub}</p>
          </Button>
        ))}
        <Button variant="music" size="free" onClick={() => setPanel("video-audio")} className="press animate-rise col-span-2 flex items-center gap-4 rounded-2xl bg-card/80 p-4 text-left shadow-lg" style={{ animationDelay: "240ms" }}>
          <Clapperboard className="h-8 w-8 shrink-0 text-indigo-400" />
          <span><span className="block font-bold">Vídeo em áudio</span><span className="block text-sm text-muted-foreground">Extraia o áudio dos seus vídeos</span></span>
        </Button>
      </div>

      <h3 className="animate-rise mt-8 text-2xl font-extrabold" style={{ animationDelay: "280ms" }}>Personalizar</h3>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button variant="music" size="free" onClick={() => setPanel("theme")} className="press animate-rise relative h-32 overflow-hidden rounded-2xl p-4 text-left shadow-lg" style={{ background: "linear-gradient(135deg, oklch(0.4 0.16 300), oklch(0.55 0.2 350))", animationDelay: "320ms" }}>
          <Palette aria-hidden className="absolute -right-3 -bottom-4 h-24 w-24 rotate-12 text-white/25" />
          <p className="relative text-lg font-bold">Tema</p>
          <p className="relative text-sm text-white/85">Cores do app</p>
        </Button>
        <Button variant="music" size="free" onClick={() => setPanel("widget")} className="press animate-rise relative h-32 overflow-hidden rounded-2xl p-4 text-left shadow-lg" style={{ background: "linear-gradient(135deg, oklch(0.45 0.15 255), oklch(0.55 0.16 200))", animationDelay: "380ms" }}>
          <LayoutGrid aria-hidden className="absolute -right-3 -bottom-4 h-24 w-24 rotate-12 text-white/25" />
          <p className="relative text-lg font-bold">Widget</p>
          <p className="relative text-sm text-white/85">Mini player</p>
        </Button>
      </div>

      <h3 className="animate-rise mt-8 text-2xl font-extrabold" style={{ animationDelay: "420ms" }}>Estatísticas de música</h3>
      <div className="animate-rise mt-3 rounded-2xl bg-card/80 p-4 shadow-lg" style={{ animationDelay: "460ms" }}>
        <Button variant="music" size="free" onClick={() => toast(`Você tem ${plural(p.tracks.length, "música", "músicas")} e ouviu ${p.recent.length} recentemente`)} className="press flex w-full items-center gap-4 text-left">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary"><Headphones className="h-6 w-6 text-sky-400" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-bold">Seu resumo musical <span className="rounded-full bg-pink-grad px-2 py-0.5 text-[10px] font-extrabold tracking-wide">NOVO</span></span>
            <span className="block text-sm text-muted-foreground">Sua semana em música</span>
          </span>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Button>
        <div className="mt-4 space-y-3 border-t border-white/5 pt-4">
          <p className="flex items-center gap-3"><Music2 className="h-5 w-5 text-muted-foreground" /> Músicas próprias <span className="ml-auto text-muted-foreground">{plural(p.tracks.length, "Música", "Músicas")}</span></p>
          <p className="flex items-center gap-3"><Clock3 className="h-5 w-5 text-muted-foreground" /> Tempo de escuta <span className="ml-auto text-muted-foreground">{ouvirTexto}</span></p>
          <p className="flex items-center gap-3"><Heart className="h-5 w-5 text-muted-foreground" /> Favoritos <span className="ml-auto text-muted-foreground">{p.favorites.length}</span></p>
        </div>
      </div>
    </div>
  );

  const renderVideo = () => (
    <div className="animate-rise flex flex-col items-center px-8 py-20 text-center">
      <span className="animate-glow flex h-24 w-24 items-center justify-center rounded-full bg-pink-grad shadow-2xl shadow-fuchsia-900/50"><Video className="h-11 w-11" /></span>
      <h3 className="mt-6 text-2xl font-extrabold">Vídeos do aparelho</h3>
      <p className="mt-2 max-w-xs text-muted-foreground">Em breve você vai assistir aos vídeos do seu celular por aqui, com o mesmo visual do Ws Music.</p>
      <Button variant="music" size="free" onClick={() => setSection("musica")} className="press mt-7 rounded-full bg-pink-grad px-8 py-3 font-bold shadow-lg">Voltar para a música</Button>
    </div>
  );

  const results = useMemo(() => search ? p.tracks.filter((t) => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(search.toLowerCase())) : [], [p.tracks, search]);
  const resultIds = useMemo(() => results.map((r) => r.id), [results]);

  // Enquanto a splash está na tela ou a permissão ainda está sendo
  // verificada, mostrar só a splash: nunca o botão de permissão piscando
  // para quem já permitiu.
  if (splash || (p.native && p.permission === "checking")) {
    return <Splash />;
  }

  if (p.native && p.permission !== "granted") {
    return (
      <main className="music-shell flex min-h-dvh flex-col items-center justify-center bg-app px-7 py-10 text-center text-foreground">
        <div className="w-full max-w-sm text-left"><UpdateBanner /></div>
        <img src={logo} alt="Ws Music" className="h-24 w-24 rounded-3xl shadow-2xl" />
        <h1 className="mt-6 text-3xl font-bold">Sua música começa aqui</h1>
        <p className="mt-3 max-w-sm text-muted-foreground">Para montar sua biblioteca automaticamente, permita que o Ws Music acesse os arquivos de áudio deste aparelho.</p>
        <div className="mt-7 flex w-full max-w-sm items-start gap-4 rounded-2xl bg-secondary/70 p-5 text-left">
          <ShieldCheck className="h-8 w-8 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">As músicas são lidas diretamente no Android. Nada é copiado, enviado ou compartilhado.</p>
        </div>
        {p.permission === "denied" && <p role="alert" className="mt-5 text-sm text-muted-foreground">O acesso não foi permitido. Você pode tentar novamente ou liberar o acesso nas configurações.</p>}
        <Button variant="music" size="free" onClick={() => { void p.requestAccess(); }} className="mt-7 flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-foreground py-4 font-bold text-background">
          <ShieldCheck className="h-5 w-5" /> Permitir acesso às músicas
        </Button>
        {p.permission === "denied" && <Button variant="music" size="free" onClick={() => { void p.openSettings(); }} className="mt-3 px-6 py-3 text-primary">Abrir configurações do app</Button>}
        <p className="mt-6 text-xs text-muted-foreground">Android 13 ou mais recente: acesso a música e áudio. Versões anteriores: acesso ao armazenamento.</p>
      </main>
    );
  }

  return (
    <div className="music-shell min-h-dvh bg-app text-foreground">
      <input ref={playlistFileRef} type="file" accept=".m3u,.m3u8,.json" hidden onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (file) void file.text().then((text) => { const lists = parsePlaylistFile(text, file.name, p.tracks); if (!lists.length) throw new Error(); p.importPlaylists(lists); toast("Playlist importada"); }).catch(() => toast.error("Arquivo de playlist inválido"));
      }} />

      <header className="music-header sticky top-0 z-20 bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="flex items-center gap-3 px-4 pt-5 pb-2">
          <Button variant="music" size="free" aria-label="Menu" onClick={() => setMenu(true)} className="press relative"><Menu className="h-7 w-7" /><span aria-hidden className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-pink-grad" /></Button>
          <div className="ml-auto flex items-center gap-5">
            <Button variant="music" size="free" aria-label="Buscar" onClick={() => setSearch("")} className="press"><Search className="h-6 w-6" /></Button>
            <Button variant="music" size="free" aria-label="Configurações" onClick={() => setPanel("settings")} className="press"><Settings className="h-6 w-6" /></Button>
          </div>
        </div>
        {section === "musica" && (
          <nav className="no-scrollbar flex items-end gap-7 overflow-x-auto px-4">
            {TABS.map((t) => (
              <Button variant="music" size="free" key={t} ref={(el) => { tabRefs.current[t] = el; }} onClick={() => setTab(t)}
                className={cn("relative shrink-0 pt-2 pb-3 whitespace-nowrap transition-all duration-300", tab === t ? "text-[28px] leading-8 font-extrabold" : "text-lg text-muted-foreground")}>
                {t === "Faixas" ? "Músicas" : t}
                <span aria-hidden className={cn("absolute bottom-0 left-1/2 h-1 -translate-x-1/2 rounded-full bg-pink-grad transition-all duration-300", tab === t ? "w-10 opacity-100" : "w-0 opacity-0")} />
              </Button>
            ))}
          </nav>
        )}
      </header>

      <UpdateBanner />

      {p.scanning && <div role="status" className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm"><RefreshCw className="h-4 w-4 animate-spin" /> Procurando músicas novas e removidas…</div>}

      <main key={section + tab} className="animate-fade-in pb-44">{p.loading ? <p className="p-8 text-center text-muted-foreground">Carregando…</p> : section === "mais" ? renderMais() : section === "video" ? renderVideo() : renderTab()}</main>

      {p.current && (
        <div className="mini-player fixed inset-x-0 bottom-[4.6rem] z-30 px-3 pb-[env(safe-area-inset-bottom)]">
          <div className="animate-pop grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-full bg-pink-grad py-2 pr-4 pl-2 shadow-2xl shadow-fuchsia-900/50">
            <Button variant="music" size="free" aria-label="Abrir player" onClick={() => setFull(true)} className="press">
              <Cover id={p.current.id} rounded="rounded-full" className={cn("h-12 w-12 ring-2 ring-white/40", p.playing && "animate-spin-slow")} />
            </Button>
            <Button variant="music" size="free" onClick={() => setFull(true)} className="min-w-0 text-left">
              <Marquee text={p.current.title} className="font-bold" />
              <p className="truncate text-sm text-white/80">{p.current.artist}</p>
            </Button>
            <Button variant="music" size="free" aria-label={p.playing ? "Pausar" : "Tocar"} onClick={p.toggle} className="press flex h-11 w-11 items-center justify-center">
              {p.playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="ml-0.5 h-7 w-7 fill-current" />}
            </Button>
            <Button variant="music" size="free" aria-label="Fila" onClick={() => setQueueOpen(true)} className="press"><ListMusic className="h-7 w-7" /></Button>
          </div>
        </div>
      )}

      <nav aria-label="Seções" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-background/85 pb-[max(env(safe-area-inset-bottom),0.4rem)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-md grid-cols-3">
          {([
            { id: "musica", label: "Música", icon: Disc3 },
            { id: "video", label: "Vídeo", icon: Video },
            { id: "mais", label: "Mais", icon: MoreHorizontal },
          ] as const).map((item) => (
            <Button variant="music" size="free" key={item.id} aria-pressed={section === item.id} onClick={() => setSection(item.id)}
              className={cn("press relative flex flex-col items-center gap-0.5 pt-2 text-xs transition-colors", section === item.id ? "font-bold text-foreground" : "text-muted-foreground")}>
              <item.icon className={cn("h-6 w-6 transition-transform duration-300", section === item.id && "scale-110 text-pink-brand")} />
              {item.label}
              {item.id === "mais" && <span aria-hidden className="absolute top-1.5 right-[calc(50%-1.1rem)] h-2 w-2 rounded-full bg-pink-grad" />}
            </Button>
          ))}
        </div>
      </nav>

      {full && <FullPlayer onClose={() => setFull(false)} onQueue={() => setQueueOpen(true)} onAddToPlaylist={setAddTo} />}

      {/* Side menu */}
      {menu && (
        <div className="fixed inset-0 z-40 flex">
          <div className="animate-fade-in absolute inset-0 bg-background/60 backdrop-blur-[2px]" onClick={() => setMenu(false)} />
          <aside role="dialog" aria-label="Menu Ws Music" className="animate-drawer relative flex h-full w-4/5 max-w-xs flex-col overflow-y-auto bg-[oklch(0.16_0.06_268)] p-6 pt-[max(env(safe-area-inset-top),1.5rem)] shadow-2xl">
            <Disc3 aria-hidden className="absolute -top-10 -right-12 h-44 w-44 text-white/5" />
            <div className="relative flex items-center gap-3">
              <img src={logo} alt="Ws Music" className="h-14 w-14 rounded-2xl shadow-lg" />
              <p className="text-[26px] leading-7 font-extrabold">Ws<br />Music</p>
            </div>
            <div className="relative mt-10 flex flex-col">
              {menuItems.map((i, idx) => (
                <Button variant="music" size="free" key={i.label} onClick={() => { setMenu(false); i.fn(); }} style={{ animationDelay: `${idx * 45}ms` }} className="press animate-rise flex items-center gap-5 rounded-xl px-2 py-3.5 text-left text-[17px] hover:bg-secondary/70">
                  <i.icon className="h-6 w-6 shrink-0" /> {i.label}
                  {i.label === "Temas" && <span aria-hidden className="h-2 w-2 rounded-full bg-pink-grad" />}
                </Button>
              ))}
              {!p.native && (
                <Button variant="music" size="free" onClick={() => { setMenu(false); void askNotifications(); }} className="press flex items-center gap-5 rounded-xl px-2 py-3.5 text-left text-[17px] hover:bg-secondary/70">
                  <Bell className="h-6 w-6 shrink-0" /> Ativar notificações
                </Button>
              )}
              <Button variant="music" size="free" onClick={() => { setMenu(false); void p.scan(); }} className="press flex items-center gap-5 rounded-xl px-2 py-3.5 text-left text-[17px] hover:bg-secondary/70">
                <RefreshCw className={cn("h-6 w-6 shrink-0", p.scanning && "animate-spin")} /> Atualizar biblioteca
              </Button>
            </div>
            <p className="relative mt-auto pt-8 text-sm text-muted-foreground">{plural(p.tracks.length, "música", "músicas")} na biblioteca</p>
          </aside>
        </div>
      )}

      {/* Search */}
      {search !== null && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-app pt-[env(safe-area-inset-top)]">
          <div className="sticky top-0 flex items-center gap-3 bg-background/80 px-4 py-3 backdrop-blur-md">
            <div className="flex flex-1 items-center gap-2 rounded-full bg-secondary px-4 py-2.5">
              <Search className="h-5 w-5 text-muted-foreground" />
              <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar músicas, artistas, álbuns" className="w-full bg-transparent outline-hidden placeholder:text-muted-foreground" />
            </div>
            <Button variant="music" size="free" onClick={() => setSearch(null)}>Cancelar</Button>
          </div>
          {search && !results.length && <p className="p-8 text-center text-muted-foreground">Nenhum resultado</p>}
          {results.map((t, i) => <TrackRow key={t.id} t={t} list={resultIds} i={i} active={p.current?.id === t.id} playing={p.playing} selected={selected.includes(t.id)} {...rowProps} />)}
        </div>
      )}

      {/* List detail */}
      {view && (
        <div className="fixed inset-0 z-20 overflow-y-auto bg-app pt-[env(safe-area-inset-top)] pb-32">
          <div className="sticky top-0 z-10 flex items-center gap-3 bg-background/80 px-4 py-3 backdrop-blur-md">
            <Button variant="music" size="free" aria-label="Voltar" onClick={() => setView(null)}><X className="h-6 w-6" /></Button>
            <p className="truncate text-xl font-bold">{view.title}</p>
          </div>
          <p className="px-4 py-2 text-muted-foreground">{plural(view.ids.length, "música", "músicas")}</p>
          <PlayBar list={view.ids} onPlay={p.playList} />
          {view.ids.map((id, i) => { const t = byId.get(id); return t ? <TrackRow key={id} t={t} list={view.ids} i={i} active={p.current?.id === t.id} playing={p.playing} selected={selected.includes(t.id)} {...rowProps} /> : null; })}
        </div>
      )}

      {/* Sheets */}
      {(queueOpen || addTo || trackMenu) && (
        <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-background/60" onClick={() => { setQueueOpen(false); setAddTo(null); setTrackMenu(null); }}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[70vh] animate-slide-up overflow-y-auto rounded-t-3xl bg-popover pb-[max(env(safe-area-inset-bottom),1rem)]">
            <div className="mx-auto my-3 h-1 w-10 rounded-full bg-foreground/30" />
            {queueOpen && (
              <>
                <p className="px-5 pb-2 text-lg font-bold">Fila ({p.queue.length})</p>
                {p.queue.map((id, i) => { const t = byId.get(id); return t ? <TrackRow key={`${id}-${i}`} t={t} list={p.queue} i={i} active={p.current?.id === t.id} playing={p.playing} selected={selected.includes(t.id)} {...rowProps} /> : null; })}
              </>
            )}
            {addTo && (
              <>
                <p className="px-5 pb-2 text-lg font-bold">Adicionar à playlist</p>
                <Button variant="music" size="free" onClick={newPlaylist} className="flex w-full items-center gap-3 px-5 py-3"><Plus className="h-5 w-5 text-primary" /> Nova lista</Button>
                {p.playlists.map((pl) => (
                  <Button variant="music" size="free" key={pl.id} onClick={() => { p.addToPlaylist(pl.id, addTo); setAddTo(null); toast(`Adicionada a ${pl.name}`); }} className="flex w-full items-center gap-3 px-5 py-3 text-left">
                    <ListMusic className="h-5 w-5 text-primary" /> {pl.name}
                  </Button>
                ))}
              </>
            )}
            {trackMenu && (
              <>
                <p className="truncate px-5 pb-2 text-lg font-bold">{trackMenu.title}</p>
                <Button variant="music" size="free" onClick={() => { p.toggleFavorite(trackMenu.id); setTrackMenu(null); }} className="flex w-full items-center gap-3 px-5 py-3"><Heart className="h-5 w-5 text-primary" /> {p.favorites.includes(trackMenu.id) ? "Remover dos favoritos" : "Favoritar"}</Button>
                <Button variant="music" size="free" onClick={() => { setAddTo(trackMenu.id); setTrackMenu(null); }} className="flex w-full items-center gap-3 px-5 py-3"><ListMusic className="h-5 w-5 text-primary" /> Adicionar à playlist</Button>
                <Button variant="music" size="free" onClick={() => { p.removeTrack(trackMenu.id); setTrackMenu(null); }} className="flex w-full items-center gap-3 px-5 py-3 text-destructive"><Trash2 className="h-5 w-5" /> Remover da biblioteca</Button>
              </>
            )}
          </div>
        </div>
      )}
      {splash && <Splash />}

      <Dialog open={panel !== null} onOpenChange={(on) => { if (!on) setPanel(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl">
          <DialogTitle>{panel === "eq" ? "Equalizador" : panel === "timer" ? "Temporizador" : panel === "boost" ? "Amplificador de Volume" : panel === "driving" ? "Modo de condução" : panel === "theme" ? "Temas" : panel === "widget" ? "Widget" : panel === "video-audio" ? "Vídeo em áudio" : "Configurações"}</DialogTitle>
          <DialogDescription>{panel === "eq" ? "Ajustes de frequência" : panel === "timer" ? "Parar a reprodução em" : panel === "boost" ? "Realce todas as frequências" : panel === "driving" ? "Controles grandes, sem distração" : panel === "theme" ? "Escolha a cor de destaque do app" : panel === "widget" ? "Controle a música sem abrir o app" : panel === "video-audio" ? "Extraia o áudio dos seus vídeos" : "Ajustes do Ws Music"}</DialogDescription>
          {panel === "eq" && <div className="space-y-4">
            <div aria-hidden className="flex h-10 items-end justify-center gap-1.5">{[0.5,0.85,0.65,1,0.7,0.9,0.55].map((h, i) => <span key={i} className={cn("w-2 rounded-full bg-pink-grad", p.playing && "eq-bar")} style={{ height: `${h * 100}%`, animationDelay: `${i * 0.13}s` }} />)}</div>
            {p.eq.map((gain, i) => <label key={i} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-3 text-sm">
              <span>{["60 Hz", "250 Hz", "1 kHz", "4 kHz", "12 kHz"][i]}</span>
              <input aria-label={`Equalizador ${i}`} type="range" min={-12} max={12} value={gain} onChange={(e) => p.setEq(i, Number(e.target.value))} className="accent-fuchsia-500" />
              <span className="text-right text-muted-foreground">{gain} dB</span>
            </label>)}
            <Button onClick={() => p.eq.forEach((_, i) => p.setEq(i, 0))} variant="secondary" className="w-full rounded-full">Redefinir</Button>
          </div>}
          {panel === "timer" && <div className="grid grid-cols-2 gap-3">
            {[15, 30, 45, 60].map((minutes) => <Button key={minutes} variant="secondary" className="rounded-full" onClick={() => { p.setSleep(minutes); setPanel(null); toast(`Timer: ${minutes} minutos`); }}>{minutes} min</Button>)}
            <Button className="col-span-2 rounded-full" variant="outline" onClick={() => { p.setSleep(null); setPanel(null); toast("Timer desligado"); }}>Desligar timer</Button>
          </div>}
          {panel === "boost" && <div className="space-y-4">
            <label className="grid grid-cols-[1fr_3rem] items-center gap-3 text-sm">
              <input aria-label="Amplificação" type="range" min={0} max={12} value={Math.max(0, Math.round(p.eq.reduce((a, b) => a + b, 0) / p.eq.length))} onChange={(e) => p.eq.forEach((_, i) => p.setEq(i, Number(e.target.value)))} className="accent-fuchsia-500" />
              <span className="text-right text-muted-foreground">{Math.max(0, Math.round(p.eq.reduce((a, b) => a + b, 0) / p.eq.length))} dB</span>
            </label>
            <p className="text-sm text-muted-foreground">Use com moderação para não distorcer o som nem danificar os alto-falantes.</p>
          </div>}
          {panel === "driving" && <div className="space-y-4 text-center">
            <p className="truncate font-bold">{p.current ? p.current.title : "Nenhuma música tocando"}</p>
            <div className="flex items-center justify-center gap-6">
              <Button variant="music" size="free" aria-label="Anterior" onClick={p.prev} className="press flex h-16 w-16 items-center justify-center rounded-full bg-secondary"><SkipBack className="h-8 w-8 fill-current" /></Button>
              <Button variant="music" size="free" aria-label={p.playing ? "Pausar" : "Tocar"} onClick={p.toggle} className="press flex h-24 w-24 items-center justify-center rounded-full bg-pink-grad shadow-xl">{p.playing ? <Pause className="h-11 w-11 fill-current" /> : <Play className="ml-1 h-11 w-11 fill-current" />}</Button>
              <Button variant="music" size="free" aria-label="Próxima" onClick={p.next} className="press flex h-16 w-16 items-center justify-center rounded-full bg-secondary"><SkipForward className="h-8 w-8 fill-current" /></Button>
            </div>
          </div>}
          {panel === "theme" && <div className="grid grid-cols-4 gap-3">
            {([["rosa", "linear-gradient(135deg,#a855f7,#ec4899)"], ["azul", "linear-gradient(135deg,#2563eb,#06b6d4)"], ["verde", "linear-gradient(135deg,#059669,#22c55e)"], ["laranja", "linear-gradient(135deg,#ea580c,#f59e0b)"]] as const).map(([nome, grad]) => (
              <Button variant="music" size="free" key={nome} aria-pressed={accent === nome} onClick={() => { setAccent(nome); toast(`Tema ${nome} aplicado`); }} className="press flex flex-col items-center gap-2">
                <span className={cn("h-14 w-14 rounded-full shadow-lg", accent === nome && "ring-4 ring-white/70")} style={{ background: grad }} />
                <span className="text-sm capitalize">{nome}</span>
              </Button>
            ))}
          </div>}
          {panel === "widget" && <div className="space-y-4">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-full bg-pink-grad py-2 pr-4 pl-2 shadow-lg">
              <Cover id={p.current?.id} rounded="rounded-full" className="h-11 w-11" />
              <span className="min-w-0"><span className="block truncate font-bold">{p.current?.title ?? "Ws Music"}</span><span className="block truncate text-sm text-white/80">{p.current?.artist ?? "Toque uma música"}</span></span>
              <Play className="h-6 w-6 fill-current" />
            </div>
            <p className="text-sm text-muted-foreground">O mini player flutuante e a notificação de mídia já funcionam como widget: controle a música sem abrir o app, inclusive na tela de bloqueio.</p>
          </div>}
          {panel === "video-audio" && <p className="text-sm text-muted-foreground">Em breve: escolha um vídeo do aparelho e ouça só o áudio dele aqui no Ws Music.</p>}
          {panel === "settings" && <div className="space-y-2">
            <Button variant="music" size="free" onClick={() => { setPanel(null); void p.scan(); }} className="press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"><RefreshCw className="h-5 w-5 text-pink-brand" /> Atualizar biblioteca</Button>
            {!p.native && <Button variant="music" size="free" onClick={() => { setPanel(null); void askNotifications(); }} className="press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"><Bell className="h-5 w-5 text-pink-brand" /> Ativar notificações</Button>}
            {p.native && <Button variant="music" size="free" onClick={() => { setPanel(null); void p.openSettings(); }} className="press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-secondary"><Settings className="h-5 w-5 text-pink-brand" /> Configurações do Android</Button>}
            <p className="px-3 pt-2 text-sm text-muted-foreground">{plural(p.tracks.length, "música", "músicas")} na biblioteca · Ws Music</p>
          </div>}
        </DialogContent>
      </Dialog>
      <Dialog open={newListOpen} onOpenChange={setNewListOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg">
          <DialogTitle>Nova lista de reprodução</DialogTitle>
          <DialogDescription>Nome da playlist</DialogDescription>
          <form onSubmit={(e) => { e.preventDefault(); if (!listName.trim()) return; p.createPlaylist(listName.trim()); setNewListOpen(false); toast("Lista criada"); }} className="space-y-4">
            <Input aria-label="Nome da playlist" value={listName} onChange={(e) => setListName(e.target.value)} autoFocus maxLength={80} />
            <Button type="submit" disabled={!listName.trim()} className="w-full rounded-full">Criar</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
