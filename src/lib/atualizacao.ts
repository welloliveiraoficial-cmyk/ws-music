import { App } from "@capacitor/app";
import { WsMediaStore } from "@ws-music/media-store";
import { isAndroidDevice } from "@/lib/device-library";

// Atualização dentro do app: o APK de cada versão é publicado como release
// no GitHub com tag v1.0.<numero> e asset Ws-Music.apk (download direto).
const RELEASES_URL =
  "https://api.github.com/repos/welloliveiraoficial-cmyk/ws-music/releases/latest";
const DISMISSED_KEY = "ws-music:atualizacao-dispensada";

export type AppUpdate = {
  /** Versão da release, ex.: "1.0.12". */
  version: string;
  /** URL direta do APK da release. */
  apkUrl: string;
};

/** Extrai o número final de versões como "1.0.12" ou tags como "v1.0.12". */
export function versionNumber(version: string): number | null {
  const match = version.trim().match(/^v?1\.0\.(\d+)$/);
  return match ? Number(match[1]) : null;
}

/** Verdadeiro quando a tag da release é mais nova que a versão instalada. */
export function isNewerVersion(tag: string, currentVersion: string): boolean {
  const latest = versionNumber(tag);
  const current = versionNumber(currentVersion);
  if (latest === null) return false;
  // Versão instalada fora do padrão 1.0.N (ex.: build local "1.0") é antiga.
  return current === null || latest > current;
}

type ReleaseAsset = { name?: string; browser_download_url?: string };
type Release = { tag_name?: string; assets?: ReleaseAsset[] };

/**
 * Procura uma versão nova no GitHub. Retorna null quando não há atualização,
 * quando a versão já foi dispensada ou em qualquer falha (sem internet, sem
 * release, fora do Android): a verificação nunca atrapalha o uso do app.
 */
export async function checkForUpdate(): Promise<AppUpdate | null> {
  if (!isAndroidDevice()) return null;
  try {
    const [info, response] = await Promise.all([
      App.getInfo(),
      fetch(RELEASES_URL, { headers: { Accept: "application/vnd.github+json" } }),
    ]);
    if (!response.ok) return null;
    const release = (await response.json()) as Release;
    const tag = release.tag_name ?? "";
    if (!isNewerVersion(tag, info.version)) return null;
    const version = tag.replace(/^v/, "");
    if (localStorage.getItem(DISMISSED_KEY) === version) return null;
    const apk = release.assets?.find(
      (asset) => asset.name?.toLowerCase().endsWith(".apk") && asset.browser_download_url,
    );
    if (!apk?.browser_download_url) return null;
    return { version, apkUrl: apk.browser_download_url };
  } catch {
    return null;
  }
}

/** Lembra que o usuário dispensou esta versão para não avisar de novo. */
export function dismissUpdate(version: string) {
  try {
    localStorage.setItem(DISMISSED_KEY, version);
  } catch {
    // Sem armazenamento disponível, o aviso só reaparece na próxima abertura.
  }
}

/** Baixa o APK e abre o instalador do Android; o usuário só confirma. */
export async function installUpdate(update: AppUpdate) {
  await WsMediaStore.installUpdate({ url: update.apkUrl });
}
