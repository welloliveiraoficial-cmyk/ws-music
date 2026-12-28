// @lovable.dev/vite-tanstack-config already includes tanstackStart, viteReact, tailwindcss, etc.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // Sem Nitro: o build é o shell estático do Capacitor (dist/client),
  // não um servidor. Com Nitro a saída ia para .output/public.
  nitro: false,
  tanstackStart: {
    server: { entry: "server" },
    // Gera dist/client/index.html para o shell estático do Capacitor Android.
    pages: [{ path: "/" }],
    prerender: { enabled: true, autoStaticPathsDiscovery: false },
  },
  vite: {
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        filename: "sw.js",
        outDir: "dist/client",
        manifest: false,
        workbox: {
          navigateFallback: null,
          importScripts: ["/media-actions.js"],
          globPatterns: ["**/*.{js,css,png,svg,ico,json,woff2}"],
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
              handler: "NetworkFirst",
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/assets/"),
              handler: "CacheFirst",
              options: { cacheName: "ws-assets" },
            },
          ],
        },
      }),
    ],
  },
});
