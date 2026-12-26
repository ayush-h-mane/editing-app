import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4268, strictPort: true },
});
await server.listen();
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(
      engine === chromium ? { channel: "chrome", args: ["--disable-gpu"] } : {},
    );
    try {
      const page = await browser.newPage({ serviceWorkers: "block" });
      await page.goto("http://127.0.0.1:4268/", {
        waitUntil: "domcontentloaded",
      });
      const result = await page.evaluate(async () => {
        const { tone, fx, animate, effects, filters, motions, entrances } =
          await import("/src/styles.js");
        const { blend, transitions } = await import("/src/transitions.js");
        const make = () =>
          Object.assign(document.createElement("canvas"), {
            width: 180,
            height: 120,
          }).getContext("2d");
        const source = make(),
          other = make(),
          out = make();
        for (let i = 0; i < 180; i += 6) {
          source.fillStyle = "hsl(" + i * 2 + " 68% " + (20 + (i % 61)) + "%)";
          source.fillRect(i, 0, 6, 120);
          other.fillStyle = "rgb(" + i + ",28,13)";
          other.fillRect(0, i, 180, 6);
        }
        source.fillStyle = "white";
        source.fillRect(9, 12, 128, 15);
        const read = () => out.getImageData(0, 0, 180, 120).data;
        const base = source.getImageData(0, 0, 180, 120).data;
        const failed = [];
        let count = 0;
        for (const [key, items] of Object.entries({
          filter: filters,
          effect: effects,
          motion: motions,
          entry: entrances,
          exit: entrances,
          transition: transitions,
        })) {
          for (const name of items.slice(1)) {
            count++;
            const visible = [0.123, 0.351, 0.719].some((p) => {
              out.clearRect(0, 0, 180, 120);
              out.save();
              animate(
                out,
                { [key]: name, motionMix: 90 },
                key === "exit" ? 2 - p : p,
                2,
              );
              out.drawImage(source.canvas, 0, 0);
              out.restore();
              if (key === "filter") tone(out, name, 0.8);
              if (key === "effect") fx(out, name, 0.8, p);
              if (key === "transition") blend(out, other.canvas, name, p);
              return read().some((v, i) => Math.abs(v - base[i]) > 3);
            });
            if (!visible) failed.push(key + " " + name);
          }
        }
        return { count, failed };
      });
      console.log(engine.name(), result);
      assert.deepEqual(result.failed, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
