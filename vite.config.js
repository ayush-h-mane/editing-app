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
export default {
  base,
  worker: { format: "es" },
  plugins: [
    VitePWA({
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
