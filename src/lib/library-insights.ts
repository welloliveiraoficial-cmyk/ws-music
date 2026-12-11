import type { Track } from "./library";

export function mostPlayedTracks(tracks: Track[], counts: Record<string, number>) {
  return [...tracks]
    .filter((track) => (counts[track.id] ?? 0) > 0)
    .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0));
}

export function rediscoverTracks(tracks: Track[], recent: string[], lastPlayed: Record<string, number>) {
  const recentSet = new Set(recent.slice(0, 20));
  return [...tracks]
    .filter((track) => !recentSet.has(track.id))
    .sort((a, b) => (lastPlayed[a.id] ?? 0) - (lastPlayed[b.id] ?? 0));
}

export function automaticGenrePlaylists(tracks: Track[]) {
  const groups = new Map<string, string[]>();
  tracks.forEach((track) => {
    const genre = track.genre || "Outros";
    groups.set(genre, [...(groups.get(genre) ?? []), track.id]);
  });
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([genre, ids]) => ({ name: `Mix ${genre}`, ids }));
}
