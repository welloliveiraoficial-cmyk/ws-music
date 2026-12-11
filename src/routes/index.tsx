import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { MusicApp } from "@/components/music/MusicApp";
import { PlayerProvider } from "@/components/music/player";
import { registerPwa } from "@/lib/pwa";
import { isAndroidDevice } from "@/lib/device-library";

export const Route = createFileRoute("/")({
  validateSearch: (raw: Record<string, unknown>) => ({
    tab: typeof raw["tab"] === "string" ? raw["tab"] : "Faixas",
    sort: typeof raw["sort"] === "string" ? raw["sort"] : "data",
    q: typeof raw["q"] === "string" ? raw["q"] : "",
  }),
  head: () => ({ meta: [
    { title: "Ws Music — Sua biblioteca de música" },
    { name: "description", content: "Ouça as músicas do seu aparelho no Ws Music, com biblioteca automática, playlists e reprodução em segundo plano." },
    { property: "og:title", content: "Ws Music — Sua biblioteca de música" },
    { property: "og:description", content: "Biblioteca automática do seu Android, playlists e reprodução de música em segundo plano." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});
function Index() {
  useEffect(() => { if (!isAndroidDevice()) void registerPwa(); }, []);
  return <PlayerProvider><MusicApp /></PlayerProvider>;
}
