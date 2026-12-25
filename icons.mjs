import { Leaf } from "lucide";
import { Resvg } from "@resvg/resvg-js";
import { writeFileSync, readdirSync } from "node:fs";
function write(file, n, scale = 0.57) {
  const paths = Leaf.map(([, a]) => '<path d="' + a.d + '"/>').join("");
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24"><rect width="24" height="24" fill="#c0fc68"/><g transform="translate(12 12) scale(' +
    scale +
    ') translate(-12 -12)" fill="none" stroke="#15181d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    paths +
    "</g></svg>";
  writeFileSync(file, new Resvg(svg).render().asPng());
}
for (const n of [192, 512]) await write("public/icon" + n + ".png", n);
let res = "android/app/src/main/res/";
for (let [s, n] of Object.entries({
  mdpi: 48,
  hdpi: 72,
  xhdpi: 96,
  xxhdpi: 144,
  xxxhdpi: 192,
})) {
  for (let variant of ["", "_round", "_foreground"])
    await write(
      res + "mipmap-" + s + "/ic_launcher" + variant + ".png",
      variant === "_foreground" ? n * 2.25 : n,
      variant === "_foreground" ? 0.46 : 0.57,
    );
}
for (const dir of readdirSync(res).filter(
  (x) => x.startsWith("drawable") && !x.includes("v24"),
))
  await write(res + dir + "/splash.png", 640, 0.18);
const root = "ios/App/App/Assets.xcassets/";
await write(root + "AppIcon.appiconset/AppIcon-512@2x.png", 1024);
for (let f of readdirSync(root + "Splash.imageset").filter((f) =>
  f.endsWith(".png"),
))
  await write(root + "Splash.imageset/" + f, 2732, 0.18);
