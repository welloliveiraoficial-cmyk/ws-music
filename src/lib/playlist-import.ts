import type { Track } from "./library";
import type { Playlist } from "@/components/music/player";

const normalize = (value: string) => value.split(/[\\/]/).at(-1)?.replace(/\.[^.]+$/, "").trim().toLocaleLowerCase("pt-BR") ?? "";

export function parsePlaylistFile(text: string, filename: string, tracks: Track[]): Playlist[] {
  const lookup = new Map<string, string>();
  tracks.forEach((t) => { lookup.set(normalize(t.title), t.id); if (t.filename) lookup.set(normalize(t.filename), t.id); lookup.set(t.id, t.id); });
  const resolve = (values: unknown[]) => [...new Set(values.flatMap((value) => {
    if (typeof value !== "string") return [];
    const id = lookup.get(value) ?? lookup.get(normalize(value));
    return id ? [id] : [];
  }))];
  if (/\.json$/i.test(filename)) {
    const input: unknown = JSON.parse(text);
    const rows: unknown[] = Array.isArray(input) ? input : input && typeof input === "object" && "playlists" in input && Array.isArray(input.playlists) ? input.playlists : [input];
    return rows.flatMap((row, i) => {
      if (!row || typeof row !== "object" || !("name" in row) || typeof row.name !== "string") return [];
      const values = "trackIds" in row && Array.isArray(row.trackIds) ? row.trackIds : "tracks" in row && Array.isArray(row.tracks) ? row.tracks : [];
      return [{ id: `import-${Date.now()}-${i}`, name: row.name, trackIds: resolve(values) }];
    });
  }
  const entries = text.split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#"));
  return [{ id: `import-${Date.now()}`, name: filename.replace(/\.[^.]+$/, ""), trackIds: resolve(entries) }];
}
