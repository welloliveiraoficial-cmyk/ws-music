import type { CSSProperties } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import {
  ChevronDown, Heart, ListPlus, SlidersVertical, AlarmClock, ListMusic, RotateCcw, RotateCw, Shuffle,
  SkipBack, SkipForward, Play, Pause, Repeat, Repeat1, MoreVertical,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/library";
import { usePlayer } from "./player";
import { Cover, Marquee } from "./common";

function useCoverColor(src: string | undefined) {
  const [color, setColor] = useState("var(--background-end)");
  useEffect(() => {
    if (!src) { setColor("var(--background-end)"); return; }
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 16, 16);
      const d = ctx.getImageData(0, 0, 16, 16).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i] ?? 0; g += d[i + 1] ?? 0; b += d[i + 2] ?? 0; }
      const n = d.length / 4;
      setColor(`oklch(${Math.min(0.5, 0.2 + (r + g + b) / (n * 765) * 0.3)} 0.12 260)`);
    };
    img.src = src;
  }, [src]);
  return color;
}

export function FullPlayer({ onClose, onQueue, onAddToPlaylist }: { onClose: () => void; onQueue: () => void; onAddToPlaylist: (id: string) => void }) {
  const p = usePlayer();
  const [tab, setTab] = useState<"musica" | "letra">("musica");
  const [panel, setPanel] = useState<"eq" | "timer" | null>(null);
  const t = p.current;
  const color = useCoverColor(t ? p.covers[t.id] : undefined);
  if (!t) return null;
  const fav = p.favorites.includes(t.id);
  const pct = p.duration ? (p.time / p.duration) * 100 : 0;

  const sleep = () => {
    if (p.sleepAt) { p.setSleep(null); toast("Timer desligado"); return; }
    p.setSleep(30);
    toast("A música vai parar em 30 minutos");
  };

  return (
    <div
      role="dialog" aria-label="Player completo"
      className="full-player fixed inset-0 z-50 flex animate-slide-up flex-col text-foreground"
      style={{ "--cover-tone": color } as CSSProperties}
    >
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-2">
        <Button variant="music" size="free" aria-label="Fechar player" onClick={onClose} className="p-2"><ChevronDown className="h-7 w-7" /></Button>
        <div className="flex items-center gap-3 text-xl">
          <Button variant="music" size="free" onClick={() => setTab("musica")} className={cn(tab === "musica" ? "font-bold" : "text-foreground/50")}>Música</Button>
          <span className="text-foreground/40">|</span>
          <Button variant="music" size="free" onClick={() => setTab("letra")} className={cn(tab === "letra" ? "font-bold" : "text-foreground/50")}>Letra</Button>
        </div>
        <Button variant="music" size="free" aria-label="Mais opções" onClick={() => onAddToPlaylist(t.id)} className="p-2"><MoreVertical className="h-6 w-6" /></Button>
      </div>

      {tab === "musica" ? (
        <div className="full-art flex min-h-0 flex-1 flex-col items-center justify-center px-8">
          <div className="animate-pop relative">
            <div aria-hidden className="animate-glow absolute -inset-6 rounded-[2rem] bg-pink-grad opacity-60 blur-2xl" />
            <Cover id={t.id} rounded="rounded-3xl" className="player-cover relative aspect-square w-full max-w-[270px] shadow-2xl ring-1 ring-white/20" />
          </div>
          <Marquee text={t.title} className="player-title mt-12 w-full text-center text-3xl font-bold" />
          <p className="mt-2 max-w-full truncate text-lg text-foreground/70">{t.artist}</p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <p className="text-xl font-semibold">{t.title}</p>
          <p className="mt-6 text-muted-foreground">Letra não disponível</p>
        </div>
      )}

      <div className="full-controls px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <div className="flex items-center justify-between px-2 py-4">
          <Button variant="music" size="free" aria-label="Favoritar" aria-pressed={fav} onClick={() => p.toggleFavorite(t.id)}>
            <Heart className={cn("h-7 w-7 transition-transform", fav && "scale-110 fill-pink-500 text-pink-500")} />
          </Button>
          <Button variant="music" size="free" aria-label="Adicionar à playlist" onClick={() => onAddToPlaylist(t.id)}><ListPlus className="h-7 w-7" /></Button>
          <Button variant="music" size="free" aria-label="Equalizador" onClick={() => setPanel("eq")}><SlidersVertical className="h-7 w-7" /></Button>
          <Button variant="music" size="free" aria-label="Timer" onClick={() => setPanel("timer")}><AlarmClock className={cn("h-7 w-7", p.sleepAt && "text-primary")} /></Button>
          <Button variant="music" size="free" aria-label="Fila" onClick={onQueue}><ListMusic className="h-7 w-7" /></Button>
        </div>

        <div className="flex items-center gap-3 py-3">
          <Button variant="music" size="free" aria-label="Voltar 10 segundos" onClick={() => p.skip(-10)} className="relative">
            <RotateCcw className="h-8 w-8" /><span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold">10</span>
          </Button>
          <div className="relative flex-1">
            <div className="h-1.5 rounded-full bg-foreground/25">
              <div className="h-1.5 rounded-full bg-pink-grad transition-[width] duration-200" style={{ width: `${pct}%` }} />
            </div>
            <div
              className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pink-grad px-2.5 py-0.5 text-xs font-bold whitespace-nowrap shadow-lg"
              style={{ left: `clamp(2.5rem, ${pct}%, calc(100% - 2.5rem))` }}
            >
              {formatTime(p.time)} / {formatTime(p.duration)}
            </div>
            <input
              type="range" min={0} max={p.duration || 0} step={0.1} value={p.time} aria-label="Progresso"
              onChange={(e) => p.seek(Number(e.target.value))}
              className="absolute inset-0 -top-3 h-7 w-full cursor-pointer opacity-0"
            />
          </div>
          <Button variant="music" size="free" aria-label="Avançar 10 segundos" onClick={() => p.skip(10)} className="relative">
            <RotateCw className="h-8 w-8" /><span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold">10</span>
          </Button>
        </div>

        <div className="flex items-center justify-between py-4">
          <Button variant="music" size="free" aria-label="Aleatório" aria-pressed={p.shuffle} onClick={() => p.setShuffle(!p.shuffle)}>
            <Shuffle className={cn("h-7 w-7", p.shuffle ? "text-primary" : "text-foreground/50")} />
          </Button>
          <Button variant="music" size="free" aria-label="Anterior" onClick={p.prev}><SkipBack className="h-8 w-8 fill-current" /></Button>
          <Button variant="music" size="free" aria-label={p.playing ? "Pausar" : "Tocar"} onClick={p.toggle} className="press flex h-20 w-20 items-center justify-center rounded-full bg-pink-grad shadow-2xl shadow-fuchsia-900/60">
            {p.playing ? <Pause className="h-9 w-9 fill-current" /> : <Play className="ml-1 h-9 w-9 fill-current" />}
          </Button>
          <Button variant="music" size="free" aria-label="Próxima" onClick={p.next}><SkipForward className="h-8 w-8 fill-current" /></Button>
          <Button variant="music" size="free" aria-label={`Repetir: ${p.repeat === "none" ? "nenhuma" : p.repeat === "all" ? "todas" : "uma"}`} onClick={p.cycleRepeat}>
            {p.repeat === "one" ? <Repeat1 className="h-7 w-7 text-primary" /> : <Repeat className={cn("h-7 w-7", p.repeat === "all" ? "text-primary" : "text-foreground/50")} />}
          </Button>
        </div>
      </div>
      <Dialog open={panel !== null} onOpenChange={(on) => { if (!on) setPanel(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg">
          <DialogTitle>{panel === "eq" ? "Equalizador" : "Timer"}</DialogTitle>
          <DialogDescription>{panel === "eq" ? "Ajustes de frequência" : "Parar a reprodução em"}</DialogDescription>
          {panel === "eq" ? <div className="space-y-4">
            {p.eq.map((gain, i) => <label key={i} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-3 text-sm">
              <span>{["60 Hz", "250 Hz", "1 kHz", "4 kHz", "12 kHz"][i]}</span>
              <input aria-label={`Equalizador ${i}`} type="range" min={-12} max={12} value={gain} onChange={(e) => p.setEq(i, Number(e.target.value))} className="accent-primary" />
              <span className="text-right text-muted-foreground">{gain} dB</span>
            </label>)}
            <Button onClick={() => p.eq.forEach((_, i) => p.setEq(i, 0))} variant="secondary" className="w-full rounded-full">Redefinir</Button>
          </div> : <div className="grid grid-cols-2 gap-3">
            {[15, 30, 45, 60].map((minutes) => <Button key={minutes} variant="secondary" className="rounded-full" onClick={() => { p.setSleep(minutes); setPanel(null); toast(`Timer: ${minutes} minutos`); }}>{minutes} min</Button>)}
            <Button className="col-span-2 rounded-full" variant="outline" onClick={() => { p.setSleep(null); setPanel(null); }}>Desligar timer</Button>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
