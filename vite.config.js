import { cpSync } from "node:fs";
import { VitePWA } from "vite-plugin-pwa";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", {
  recursive: true,
  filter: (p) => !p.includes("mask_tracker"),
});
export default {
  plugins: [
    VitePWA({
      manifest: {
        name: "Spliceleaf Studio",
        short_name: "Spliceleaf",
        theme_color: "#101116",
        background_color: "#101116",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: "/icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,wasm,tflite}"],
        maximumFileSizeToCacheInBytes: 16000000,
      },
    }),
  ],
};
