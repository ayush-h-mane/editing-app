import { cpSync } from "node:fs";
import { VitePWA } from "vite-plugin-pwa";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", {
  recursive: true,
  filter: (p) => !p.includes("mask_tracker"),
});
cpSync("node_modules/onnxruntime-web/dist", "public/ort", {
  recursive: true,
  filter: (p) =>
    !p.includes("threaded")
      ? p.endsWith("dist")
      : /threaded(\.jsep)?\.(mjs|wasm)$/.test(p),
});
const base = process.env.PAGES_BASE || "/";
const android = process.env.SPLICELEAF_ANDROID === "1";
export default {
  base,
  worker: { format: "es" },
  plugins: [
    android
      ? {
          name: "retire-android-web-cache",
          generateBundle() {
            // Upgrade legacy APKs without reloading an open edit or clearing drafts.
            this.emitFile({
              type: "asset",
              fileName: "sw.js",
              source: `
            self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
            self.addEventListener("activate", event => event.waitUntil((async () => {
              await self.registration.unregister();
              for (const key of await caches.keys()) {
                if (key.startsWith("workbox-precache-")) await caches.delete(key);
              }
            })()));
          `,
            });
          },
        }
      : VitePWA({
          manifest: {
            start_url: base,
            scope: base,
            name: "Spliceleaf Studio",
            short_name: "Spliceleaf",
            theme_color: "#101116",
            background_color: "#101116",
            display: "standalone",
            icons: [192, 512].map((n) => ({
              src: base + "icon" + n + ".png",
              sizes: n + "x" + n,
              type: "image/png",
            })),
          },
          workbox: {
            globPatterns: ["**/*.{js,css,html,png,wasm,tflite,mjs,onnx,json}"],
            maximumFileSizeToCacheInBytes: 36000000,
          },
        }),
  ],
};
