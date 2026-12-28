import { useNavigate, useSearch } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { loadKey } from "@/lib/library";
import { parsePlaylistFile } from "@/lib/playlist-import";
import type { Playlist } from "./player";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Menu, Sparkles, Search, Settings, ArrowUpDown, ListChecks, Shuffle, Play, Pause, MoreVertical, Heart, Music2,
  History, Plus, RotateCcw, FileInput, Folder, ScanSearch, ListMusic, X, Bell, Trash2, ShieldCheck, RefreshCw,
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
  const ids = sorted.map((t) => t.id);
  const byId = useMemo(() => new Map(p.tracks.map((t) => [t.id, t])), [p.tracks]);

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

  const TrackRow = ({ t, list, i }: { t: Track; list: string[]; i: number }) => {
    const active = p.current?.id === t.id;
    return (
      <div className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5", selecting && "grid-cols-[auto_auto_minmax(0,1fr)_auto]")}>
        {selecting && <Checkbox aria-label={`Selecionar ${t.title}`} checked={selected.includes(t.id)} onCheckedChange={(on) => setSelected((prev) => on ? [...prev, t.id] : prev.filter((id) => id !== t.id))} />}
        <Button variant="music" size="free" onClick={() => p.playList(list, i)} aria-label={`Tocar ${t.title}`}><Cover id={t.id} className="h-14 w-14" /></Button>
        <Button variant="music" size="free" onClick={() => p.playList(list, i)} className="min-w-0 text-left">
          <p className={cn("truncate text-[17px]", active && "text-primary")}>{t.title}</p>
          <p className="truncate text-sm text-muted-foreground">{t.artist} - {t.album}</p>
        </Button>
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground">{formatDate(t.addedAt)}</span>
          <Button variant="music" size="free" aria-label="Mais opções" onClick={() => setTrackMenu(t)} className="p-1.5 text-muted-foreground"><MoreVertical className="h-5 w-5" /></Button>
        </div>
      </div>
    );
  };

  const Empty = () => (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <img src={logo} alt="" className="h-20 w-20 rounded-2xl" />
      <h1 className="mt-4 text-2xl font-bold">Ws Music</h1>
      <p className="mt-2 text-muted-foreground">Nenhuma música encontrada</p>
      <p className="mt-1 text-sm text-muted-foreground">{p.native ? "Toque em Escanear Música para atualizar a biblioteca do aparelho." : "Abra o APK do Ws Music no Android para acessar automaticamente as músicas do aparelho."}</p>
      {p.native && <Button variant="music" size="free" onClick={() => { void p.scan(); }} disabled={p.scanning} className="mt-6 flex items-center justify-center gap-2 rounded-full bg-foreground px-8 py-3 font-semibold text-background"><RefreshCw className={cn("h-5 w-5", p.scanning && "animate-spin")} /> Atualizar biblioteca</Button>}
    </div>
  );

  const PlayBar = ({ list }: { list: string[] }) => (
    <div className="grid grid-cols-2 gap-3 px-4 pb-2">
      <Button variant="music" size="free" disabled={!list.length} onClick={() => p.playList(list, 0, true)} className="flex items-center justify-center gap-2 rounded-full bg-secondary py-3 font-semibold"><Shuffle className="h-5 w-5" /> Aleatório</Button>
      <Button variant="music" size="free" disabled={!list.length} onClick={() => p.playList(list, 0)} className="flex items-center justify-center gap-2 rounded-full bg-foreground py-3 font-semibold text-background"><Play className="h-5 w-5 fill-current" /> Reproduzir</Button>
    </div>
  );

  const mostPlayed = mostPlayedTracks(p.tracks, p.playCounts);
  const rediscover = rediscoverTracks(p.tracks, p.recent, p.lastPlayed);
  const genreLists = automaticGenrePlaylists(p.tracks);
  const special = [
    { name: "Meus favoritos", ids: p.favorites.filter((id) => byId.has(id)), icon: Heart, cls: "bg-chart-2/50", iconCls: "fill-chart-5 text-chart-5" },
    { name: "Adicionados recentemente", ids: [...p.tracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 50).map((t) => t.id), icon: Music2, cls: "bg-chart-3/50", iconCls: "text-chart-5" },
    { name: "Reproduzidos recentemente", ids: p.recent.filter((id) => byId.has(id)), icon: History, cls: "bg-chart-4/50", iconCls: "text-foreground" },
    { name: "Mais tocadas", ids: mostPlayed.map((t) => t.id), icon: Sparkles, cls: "bg-chart-1/40", iconCls: "text-primary" },
  ];

  const renderTab = () => {
    if (!p.tracks.length && tab === "Para você") return <Empty />;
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
            <PlayBar list={ids} />
            {!sorted.length && <Empty />}
            {sorted.map((t, i) => <TrackRow key={t.id} t={t} list={ids} i={i} />)}
          </>
        );
      case "Playlists":
        return (
          <div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-xl">{plural(special.length + genreLists.length + p.playlists.length, "Lista de reprodução", "Listas de reprodução")}</span>
              <Button variant="music" size="free" aria-label="Criar lista" onClick={newPlaylist}><Plus className="h-6 w-6" /></Button>
            </div>
            {special.map((s) => (
              <Button variant="music" size="free" key={s.name} onClick={() => setView({ title: s.name, ids: s.ids })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className={cn("flex h-14 w-14 items-center justify-center rounded-xl", s.cls)}><s.icon className={cn("h-7 w-7", s.iconCls)} /></div>
                <div className="min-w-0"><p className="truncate text-[17px]">{s.name}</p><p className="text-sm text-muted-foreground">{plural(s.ids.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            {genreLists.map((genre, i) => (
              <Button variant="music" size="free" key={genre.name} onClick={() => setView({ title: genre.name, ids: genre.ids })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className={cn("flex h-14 w-14 items-center justify-center rounded-xl", AVATAR[i % AVATAR.length])}><Music2 className="h-7 w-7" /></div>
                <div className="min-w-0"><p className="truncate text-[17px]">{genre.name}</p><p className="text-sm text-muted-foreground">{plural(genre.ids.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            <p className="px-4 pt-6 pb-2 text-lg text-muted-foreground">Minhas Playlists ({p.playlists.length})</p>
            {p.playlists.map((pl) => (
              <Button variant="music" size="free" key={pl.id} onClick={() => setView({ title: pl.name, ids: pl.trackIds })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <Cover id={pl.trackIds[0]} className="h-14 w-14" />
                <div className="min-w-0"><p className="truncate text-[17px]">{pl.name}</p><p className="text-sm text-muted-foreground">{plural(pl.trackIds.length, "música", "músicas")}</p></div>
              </Button>
            ))}
            <Button variant="music" size="free" onClick={newPlaylist} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary"><Plus className="h-7 w-7 text-primary" /></div>
              <span className="text-[17px]">Criar lista de reprodução</span>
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
          <>
          <p className="px-4 py-4 text-xl">{plural(groupBy(p.tracks, (t) => t.album).length, "Álbum", "Álbuns")}</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 px-4 py-3">
            {groupBy(p.tracks, (t) => t.album).map(([name, list]) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} className="min-w-0 text-left">
                <div className="relative pr-5">
                  <div className="absolute top-[6%] right-0 aspect-square h-[88%] rounded-full bg-vinyl shadow-lg" />
                  <Cover id={list[0]?.id} rounded="rounded-lg" className="relative aspect-square w-full shadow-xl" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{plural(list.length, "música", "músicas")}</p>
                <p className="truncate font-semibold">{name}</p>
                <p className="truncate text-sm text-muted-foreground">{list[0]?.artist}</p>
              </Button>
            ))}
          </div>
          </>
        );
      case "Artistas":
        return (
          <div>
            <p className="px-4 py-4 text-xl">{plural(groupBy(p.tracks, (t) => t.artist).length, "Artista", "Artistas")}</p>
            {groupBy(p.tracks, (t) => t.artist).map(([name, list], i) => (
              <Button variant="music" size="free" key={name} onClick={() => setView({ title: name, ids: list.map((t) => t.id) })} className="flex w-full items-center gap-4 px-4 py-2.5 text-left">
                <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold", AVATAR[i % AVATAR.length])}>{name.charAt(0).toUpperCase()}</div>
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

  const results = search ? p.tracks.filter((t) => `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(search.toLowerCase())) : [];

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
        <Button variant="music" size="free" disabled={p.permission === "checking"} onClick={() => { void p.requestAccess(); }} className="mt-7 flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-foreground py-4 font-bold text-background">
          <ShieldCheck className="h-5 w-5" /> {p.permission === "checking" ? "Verificando acesso…" : "Permitir acesso às músicas"}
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

      <header className="music-header sticky top-0 z-20 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 pt-5 pb-4">
          <Button variant="music" size="free" aria-label="Menu" onClick={() => setMenu(true)}><Menu className="h-7 w-7" /></Button>
          <Button variant="music" size="free" onClick={() => toast(`Você tem ${plural(p.tracks.length, "música", "músicas")} e ouviu ${p.recent.length} recentemente`)} className="flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold">
            Ver seu resumo <Sparkles className="h-4 w-4" />
          </Button>
          <div className="ml-auto flex items-center gap-4">
            <Button variant="music" size="free" aria-label="Buscar" onClick={() => setSearch("")}><Search className="h-6 w-6" /></Button>
            <Button variant="music" size="free" aria-label="Configurações" onClick={() => setMenu(true)}><Settings className="h-6 w-6" /></Button>
          </div>
        </div>
        <nav className="no-scrollbar flex gap-7 overflow-x-auto px-4">
          {TABS.map((t) => (
            <Button variant="music" size="free" key={t} ref={(el) => { tabRefs.current[t] = el; }} onClick={() => setTab(t)}
              className={cn("relative shrink-0 pt-2 pb-3 whitespace-nowrap transition-all", tab === t ? "text-2xl font-bold" : "text-lg text-muted-foreground")}>
              {t}
              {tab === t && <span className="absolute bottom-0 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-primary" />}
            </Button>
          ))}
        </nav>
      </header>

      <UpdateBanner />

      {p.scanning && <div role="status" className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm"><RefreshCw className="h-4 w-4 animate-spin" /> Procurando músicas novas e removidas…</div>}

      <main className="pb-32">{p.loading ? <p className="p-8 text-center text-muted-foreground">Carregando…</p> : renderTab()}</main>

      {p.current && (
        <div className="mini-player fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-t border-border bg-card/95 px-4 py-2.5 backdrop-blur-md">
            <Button variant="music" size="free" aria-label="Abrir player" onClick={() => setFull(true)}>
              <Cover id={p.current.id} rounded="rounded-full" className={cn("h-14 w-14 ring-2 ring-foreground/20", p.playing && "animate-spin-slow")} />
            </Button>
            <Button variant="music" size="free" onClick={() => setFull(true)} className="min-w-0 text-left">
              <Marquee text={p.current.title} className="text-[17px] font-bold" />
              <p className="truncate text-sm text-muted-foreground">{p.current.artist} - {p.current.album}</p>
            </Button>
            <Button variant="music" size="free" aria-label={p.playing ? "Pausar" : "Tocar"} onClick={p.toggle} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-foreground/70">
              {p.playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </Button>
            <Button variant="music" size="free" aria-label="Fila" onClick={() => setQueueOpen(true)}><ListMusic className="h-7 w-7" /></Button>
          </div>
        </div>
      )}

      {full && <FullPlayer onClose={() => setFull(false)} onQueue={() => setQueueOpen(true)} onAddToPlaylist={setAddTo} />}

      {/* Side menu */}
      {menu && (
        <div className="fixed inset-0 z-40 flex" onClick={() => setMenu(false)}>
          <aside role="dialog" aria-label="Menu Ws Music" onClick={(e) => e.stopPropagation()} className="flex h-full w-4/5 max-w-xs animate-slide-up flex-col bg-app p-5 pt-[max(env(safe-area-inset-top),1.5rem)]">
            <div className="flex items-center gap-3">
              <img src={logo} alt="Ws Music" className="h-14 w-14 rounded-2xl" />
              <p className="text-2xl font-bold">Ws Music</p>
            </div>
            <div className="mt-8 flex flex-col gap-1">
              {[
                ...(!p.native ? [{ label: "Ativar notificações", icon: Bell, fn: askNotifications }] : []),
                { label: "Atualizar biblioteca", icon: RefreshCw, fn: () => { setMenu(false); void p.scan(); } },
              ].map((i) => (
                <Button variant="music" size="free" key={i.label} onClick={i.fn} className="flex items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-secondary">
                  <i.icon className="h-6 w-6 text-primary" /> {i.label}
                </Button>
              ))}
            </div>
            <p className="mt-auto text-sm text-muted-foreground">{plural(p.tracks.length, "música", "músicas")} na biblioteca</p>
          </aside>
          <div className="flex-1 bg-background/60" />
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
          {results.map((t, i) => <TrackRow key={t.id} t={t} list={results.map((r) => r.id)} i={i} />)}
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
          <PlayBar list={view.ids} />
          {view.ids.map((id, i) => { const t = byId.get(id); return t ? <TrackRow key={id} t={t} list={view.ids} i={i} /> : null; })}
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
                {p.queue.map((id, i) => { const t = byId.get(id); return t ? <TrackRow key={`${id}-${i}`} t={t} list={p.queue} i={i} /> : null; })}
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
