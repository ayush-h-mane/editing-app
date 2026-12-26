import { build } from "vite";
import { readFile } from "node:fs/promises";

process.env.SPLICELEAF_ANDROID = "1";
delete process.env.PAGES_BASE;
await build();
const html = await readFile("dist/index.html", "utf8");
if (html.includes("registerSW.js") || !html.includes('src="/assets/'))
  throw Error("Android must load the packaged editor without a web cache");
