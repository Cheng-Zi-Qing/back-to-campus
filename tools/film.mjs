import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { duskAt, evened, openAt, poseAt, shadedFor } from "./filmPath.mjs";
import { launch } from "./openMap.mjs";

const [schoolId, name, file, quality = "full"] = process.argv.slice(2);
const QUALITIES = { draft: { rate: 10, width: 960, height: 540, sharpness: 1 }, full: { rate: 60, width: 1920, height: 1080, sharpness: 1.5 } };
const { rate, width, height, sharpness } = QUALITIES[quality] ?? {};
if (!file || !rate) throw new Error("usage: pnpm film <school> <name in schools/<school>/films> <file.mp4> [draft|full]");
const MAP_URL = process.env.MAP_URL ?? "http://localhost:5199/map.html";
const READY_MS = 90_000;
const EVEN_SECONDS = 0.8;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(#eyelids):not(canvas){visibility:hidden!important}";
const { keys, nightfall, look = "real", shaded, sound, cheers, cut, blink, black = 0 } = JSON.parse(readFileSync(`schools/${schoolId}/films/${name}.json`, "utf8"));
const seconds = cut ?? keys.at(-1).at;
const poses = Array.from({ length: Math.round(seconds * rate) }, (_, index) => ({ at: index / rate, ...poseAt(keys, index / rate) }));
const dusk = poses.map(({ at }) => (nightfall === undefined ? 0 : duskAt(nightfall, at)));
const frames = `${file}.frames`;
const run = (args) => {
  const { status, stderr } = spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { encoding: "utf8" });
  if (status !== 0) throw new Error(`ffmpeg failed: ${stderr}`);
};

rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharpness })).newPage();
page.on("pageerror", (error) => process.stderr.write(`page error: ${error.message}\n`));
const [first] = keys;
await page.goto(`${MAP_URL}?school=${schoolId}&look=${look}&film#${first.x},${first.z},${first.heading},${first.pitch}`, { waitUntil: "commit" });
await page.waitForFunction(() => window.campusFilm && document.body.dataset.grown, undefined, { timeout: READY_MS });
await page.addStyleTag({ content: ONLY_THE_CAMPUS });
const ground = evened(await page.evaluate((spots) => spots.map(({ x, z }) => window.campusFilm.groundAt(x, z)), poses), Math.round(EVEN_SECONDS * rate));
const shades = poses.map((pose) => shadedFor(shaded, pose));
const shadeGround = evened(await page.evaluate((spots) => spots.map(({ x, z }) => window.campusFilm.groundAt(x, z)), shades), Math.round(EVEN_SECONDS * rate));
const cheersFile = join(frames, "cheers.f32");
if (cheers !== undefined) writeFileSync(cheersFile, Buffer.from(await page.evaluate(({ wanted, long }) => window.campusFilm.cheers(wanted, long), { wanted: cheers, long: seconds }), "base64"));
const passes = [{ time: "day", isNeeded: (index) => dusk[index] < 1 }, { time: "sunset", isNeeded: (index) => dusk[index] > 0 }];
const picture = (time, index) => join(frames, `${time}-${String(index).padStart(5, "0")}.jpg`);
for (const { time, isNeeded } of passes) {
  await page.evaluate((wanted) => window.campusFilm.begin(wanted), time);
  let skipped = 0;
  for (const [index, pose] of poses.entries()) {
    skipped += 1 / rate;
    if (!isNeeded(index)) continue;
    await page.evaluate((frame) => window.campusFilm.show(frame), { eye: { x: pose.x, y: ground[index] + pose.up, z: pose.z }, heading: pose.heading, pitch: pose.pitch, step: skipped, open: openAt(blink, pose.at + 1 / rate), shaded: { ...shades[index], y: shadeGround[index] } });
    skipped = 0;
    await page.screenshot({ path: picture(time, index), type: "jpeg", quality: 96 });
    if (index % rate === 0) process.stdout.write(`${time} ${index / rate} s of ${seconds}\n`);
  }
}
await browser.close();

const passOf = (time, isNeeded) => {
  const from = dusk.findIndex((_, index) => isNeeded(index));
  return ["-framerate", String(rate), "-start_number", String(from), "-i", join(frames, `${time}-%05d.jpg`)];
};
const fade = `scale=${width}:${height}:flags=lanczos,format=yuv420p`;
const [from, to] = nightfall ?? [seconds, seconds];
const eased = `'A*(1-(3*pow(clip((T)/${to - from},0,1),2)-2*pow(clip((T)/${to - from},0,1),3)))+B*(3*pow(clip((T)/${to - from},0,1),2)-2*pow(clip((T)/${to - from},0,1),3))'`;
const start = dusk.findIndex((share) => share > 0) / rate;
const end = dusk.findIndex((share) => share === 1) / rate;
const pictures = nightfall === undefined
  ? { inputs: passOf("day", () => true), graph: `[0:v]${fade}[v]` }
  : { inputs: [...passOf("day", passes[0].isNeeded), ...passOf("sunset", passes[1].isNeeded)], graph: `[0:v]${fade},split[a][b];[1:v]${fade},split[c][d];[a]trim=end=${start},setpts=PTS-STARTPTS[p];[b]trim=start=${start},setpts=PTS-STARTPTS[q];[c]trim=end=${end - start},setpts=PTS-STARTPTS[r];[d]trim=start=${end - start},setpts=PTS-STARTPTS[s];[q][r]blend=all_expr=${eased}:shortest=1[m];[p][m][s]concat=n=3[v]` };
const firstSound = nightfall === undefined ? 1 : 2;
const tracks = [
  ...(sound === undefined ? [] : [{ input: ["-stream_loop", "-1", "-i", `public/sound/${sound.file}`], filter: `volume=${sound.volume},atrim=end=${seconds},afade=t=in:d=1,aresample=48000,aformat=channel_layouts=stereo` }]),
  ...(cheers === undefined ? [] : [{ input: ["-f", "f32le", "-ar", "48000", "-ac", "2", "-i", cheersFile], filter: "anull" }]),
];
const heard = tracks.length === 0 ? { inputs: [], graph: "", maps: [] } : {
  inputs: tracks.flatMap(({ input }) => input),
  graph: `;${tracks.map(({ filter }, index) => `[${firstSound + index}:a]${filter}[t${index}]`).join(";")};${tracks.map((_, index) => `[t${index}]`).join("")}amix=inputs=${tracks.length}:normalize=0:duration=longest,alimiter=limit=0.95:level=0,atrim=end=${seconds},apad=pad_dur=${black}[heard]`,
  maps: ["-map", "[heard]", "-c:a", "aac", "-b:a", "192k"],
};
run([...pictures.inputs, ...heard.inputs, "-filter_complex", `${pictures.graph};[v]tpad=stop_mode=add:stop_duration=${black}:color=black[film]${heard.graph}`, "-map", "[film]", ...heard.maps, "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", file]);
rmSync(frames, { recursive: true });
process.stdout.write(`${file}: ${seconds + black} s, ${width}x${height}, ${rate} pictures per second\n`);
