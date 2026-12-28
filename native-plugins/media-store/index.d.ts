import type { PluginListenerHandle } from "@capacitor/core";

export type NativeTrack = {
  id: string;
  title: string;
  filename: string;
  artist: string;
  album: string;
  genre: string;
  folder: string;
  duration: number;
  addedAt: number;
  uri: string;
  coverUrl?: string;
};

export interface WsMediaStorePlugin {
  checkAudio(): Promise<{ granted: boolean }>;
  requestAudio(): Promise<{ granted: boolean }>;
  scan(): Promise<{ tracks: NativeTrack[] }>;
  updatePlayback(options: {
    title: string;
    artist: string;
    playing: boolean;
    coverUrl?: string;
    /** Álbum exibido no card de mídia do Android. */
    album?: string;
    /** Duração total em ms; sem ela o card não mostra a barra de progresso. */
    durationMs?: number;
    /** Posição atual em ms; o sistema extrapola o progresso a partir dela. */
    positionMs?: number;
    /** Controla o coração cheio/vazio no card de mídia. */
    favorite?: boolean;
  }): Promise<void>;
  stopPlayback(): Promise<void>;
  openSettings(): Promise<void>;
  /** Baixa o APK da URL e abre o instalador do Android para atualizar o app. */
  installUpdate(options: { url: string }): Promise<void>;
  addListener(
    eventName: "mediaAction",
    listener: (event: {
      action: "prev" | "toggle" | "next" | "favorite" | "close" | "seek";
      /** Presente apenas na ação "seek": posição pedida em ms. */
      positionMs?: number;
    }) => void,
  ): Promise<PluginListenerHandle>;
}

export declare const WsMediaStore: WsMediaStorePlugin;
