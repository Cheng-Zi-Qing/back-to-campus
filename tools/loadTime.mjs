import { launch } from "./openMap.mjs";

const url = `${process.env.MAP_URL ?? "http://localhost:5199/map.html"}?school=${process.argv[2] ?? "ui"}`;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
await cdp.send("Profiler.start");
const t0 = Date.now(); const long = [];
page.on("console", (m) => m.type() === "error" && console.log("ERR", m.text().slice(0, 200)));
await page.addInitScript(() => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true }); });
await page.goto(url); console.log("load event", Date.now() - t0);
let quiet = 0, last = -1;
while (quiet < 4 && Date.now() - t0 < 45000) { await page.waitForTimeout(700); const n = await page.evaluate(() => window.__long.filter(([, d]) => d > 250).length); quiet = n === last && n > 0 ? quiet + 1 : 0; last = n; }
const { profile } = await cdp.send("Profiler.stop");
console.log("long tasks", JSON.stringify(await page.evaluate(() => window.__long.filter(([, d]) => d > 150))));
const res = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => [e.name.split("/").slice(3).join("/").slice(0, 70), Math.round(e.startTime), Math.round(e.duration), Math.round(e.decodedBodySize / 1e3)]));
console.log("resources", res.length, "MB", res.reduce((s, r) => s + r[3], 0) / 1e3, "js modules", res.filter((r) => /\.ts|\.js/.test(r[0])).length, "last js", Math.max(...res.filter((r) => /\.ts|\.js/.test(r[0])).map((r) => r[1] + r[2])));
console.log(res.sort((a, b) => b[3] - a[3]).slice(0, 12).map(String).join("\n"));
const nodes = new Map(profile.nodes.map((n) => [n.id, n])); const parent = new Map(); profile.nodes.forEach((n) => n.children?.forEach((c) => parent.set(c, n.id)));
const self = new Map(), total = new Map();
profile.samples.forEach((id, i) => { const dt = profile.timeDeltas[i] / 1000; const seen = new Set(); let first = true; for (let at = id; at; at = parent.get(at)) { const { functionName: f, url, lineNumber } = nodes.get(at).callFrame; const key = `${f || "anon"} ${url.split("/").pop().split("?")[0]}:${lineNumber}`; if (first) { self.set(key, (self.get(key) ?? 0) + dt); first = false; } if (!seen.has(key)) { seen.add(key); total.set(key, (total.get(key) ?? 0) + dt); } } });
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ${k}`).join("\n");
console.log("--self\n" + top(self, 22)); console.log("--total\n" + top(total, 60));
await browser.close();
