import { describe, expect, it } from "vitest";
import { formatTime, nextIndex, type Track } from "@/lib/library";
import { parsePlaylistFile } from "@/lib/playlist-import";
import manifest from "../../public/manifest.json";
import capacitorConfig from "../../capacitor.config";
import { automaticGenrePlaylists, mostPlayedTracks, rediscoverTracks } from "@/lib/library-insights";

const track: Track = { id: "track-1", title: "Nossa Canção", filename: "nossa.mp3", artist: "Artista", album: "Álbum", genre: "Pop", folder: "Música", duration: 286, addedAt: 0 };
describe("Regras de reprodução", () => {
  it("não repete ao terminar a última faixa em modo nenhuma", () => expect(nextIndex(2, 3, "none", false)).toBe(-1));
  it("repete todas retornando à primeira faixa", () => expect(nextIndex(2, 3, "all", false)).toBe(0));
  it("repete a mesma faixa em modo uma", () => expect(nextIndex(1, 3, "one", false)).toBe(1));
  it("permite avançar manualmente em modo repetir uma", () => expect(nextIndex(1, 3, "one", true)).toBe(2));
  it("não toca uma fila vazia", () => expect(nextIndex(0, 0, "all", false)).toBe(-1));
  it("representa os tempos do player", () => { expect(formatTime(58)).toBe("0:58"); expect(formatTime(286)).toBe("4:46"); });
});
describe("Playlists locais", () => {
  it("associa caminhos M3U aos arquivos locais sem duplicar", () => expect(parsePlaylistFile("#EXTM3U\n/storage/nossa.mp3\nnossa.mp3", "Minha.m3u", [track])[0]?.trackIds).toEqual(["track-1"]));
  it("restaura playlists JSON associando títulos à biblioteca", () => expect(parsePlaylistFile('{"name":"Favoritas","tracks":["Nossa Canção","inexistente"]}', "backup.json", [track])[0]?.trackIds).toEqual(["track-1"]));
});
describe("Configuração de instalação", () => {
  it("usa os valores solicitados para o PWA", () => { expect(manifest.name).toBe("Ws Music"); expect(manifest.short_name).toBe("Ws Music"); expect(manifest.display).toBe("standalone"); expect(manifest.orientation).toBe("portrait"); expect(manifest.theme_color).toBe("#050b2e"); expect(manifest.background_color).toBe("#050b2e"); });
  it("usa o ícone maskable enviado", () => expect(manifest.icons.find((icon) => icon.purpose === "maskable")?.src).toBe("/icons/icon-maskable-512.png"));
  it("configura o aplicativo Android nativo", () => { expect(capacitorConfig.appId).toBe("com.wsmusic.app"); expect(capacitorConfig.appName).toBe("Ws Music"); expect(capacitorConfig.webDir).toBe("dist/client"); });
});
describe("Organização automática", () => {
  const segunda = { ...track, id: "track-2", title: "Antiga", genre: "Rock" };
  const terceira = { ...track, id: "track-3", title: "Esquecida", genre: "" };
  it("ordena Mais tocadas pelas reproduções salvas e ignora faixas nunca tocadas", () => {
    expect(mostPlayedTracks([track, segunda, terceira], { "track-1": 2, "track-2": 5 }).map((t) => t.id)).toEqual(["track-2", "track-1"]);
  });
  it("separa Redescubra das reproduções recentes e coloca as mais antigas primeiro", () => {
    expect(rediscoverTracks([track, segunda, terceira], ["track-1"], { "track-2": 100, "track-3": 50 }).map((t) => t.id)).toEqual(["track-3", "track-2"]);
  });
  it("cria playlists por gênero e agrupa faixas sem tag em Outros", () => {
    expect(automaticGenrePlaylists([track, segunda, terceira])).toEqual([
      { name: "Mix Pop", ids: ["track-1"] },
      { name: "Mix Rock", ids: ["track-2"] },
      { name: "Mix Outros", ids: ["track-3"] },
    ]);
  });
});
