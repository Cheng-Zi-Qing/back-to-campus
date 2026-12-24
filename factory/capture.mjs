import { join } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const PANEL = { width: 720, height: 800 };
const SETTLE_MILLISECONDS = 800;
const READY_MILLISECONDS = 30000;
const [work, page, ...keys] = process.argv.slice(2);

const server = await createServer({ server: { host: "127.0.0.1", port: 0, hmr: false }, cacheDir: "node_modules/.vite-capture", logLevel: "error" });
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=metal", "--enable-gpu", "--no-proxy-server"] });
const problems = [];
try {
  const tab = await browser.newPage({ viewport: { width: PANEL.width * 2, height: PANEL.height }, deviceScaleFactor: 2 });
  tab.on("pageerror", (error) => problems.push(error.message));
  tab.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  await tab.goto(`http://127.0.0.1:${port}/${page}`);
  await tab.waitForSelector("body[data-lighting]", { timeout: READY_MILLISECONDS });
  await tab.addStyleTag({ content: ".overlay,.places,#grain{visibility:hidden!important}" });
  for (const key of keys) {
    await tab.evaluate((chosen) => document.querySelector(`[data-photo="${chosen}"]`).click(), key);
    await tab.waitForTimeout(SETTLE_MILLISECONDS);
    await tab.screenshot({ path: join(work, `ours_${key}.png`), clip: { x: 0, y: 0, ...PANEL } });
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
process.exit(0);
