<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->


## Music app architecture
- On Android, read audio directly from MediaStore content URIs and store only metadata/history in IndexedDB; never copy or upload device audio. Legacy browser-imported blobs remain supported for existing web libraries.
- Keep playback and Media Session state in the shared player provider; screens must not create separate audio elements, to preserve playback while navigating.
- Generate the offline worker with vite-plugin-pwa and register it only through the guarded wrapper; the separate notification-event script never owns caching.
- Keep view/filter/search state in the route's search parameters so reloads preserve library navigation.
- Build downloadable Android test APKs in GitHub Actions using the committed Bun lockfile and Capacitor-generated Android project; this lets the owner install from a phone without a local Android toolchain.
- The APK repository (GitHub `welloliveiraoficial-cmyk/ws-music`, private) is not linked through Git sync; after app changes, push the tracked files to its `main` branch through the workspace GitHub API connection (Git Data API: blobs for binaries, one tree, commit, ref update), because the owner cannot connect Git sync from a phone.
