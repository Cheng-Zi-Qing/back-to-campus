import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { nextReadyMap, withReadyMap } from "./mapRelease.mjs";
import { leaksIn, privateNotes } from "./siteFiles.mjs";

const FOLDER = "data/preview/ready-map";
const FINISHED = ["aerial.jpg", "ground.png", "map.json", "roads.png", "roofs.i16", "terrain.i16"];
const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm map:pack <school>");
const say = (text) => process.stdout.write(`${text}\n`);
const placesOf = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).places : []);

const map = `public/schools/${schoolId}/map.json`;
if (!existsSync(map)) throw new Error(`${schoolId} has no map yet: run pnpm school ${schoolId} first`);
const notes = privateNotes(placesOf(`private/schools/${schoolId}/memories.json`), placesOf(`schools/${schoolId}/places.json`));
const leaks = leaksIn([{ file: map, text: readFileSync(map, "utf8") }], notes);
if (leaks.length > 0) {
  for (const leak of leaks) say(`  FAULT ${leak}`);
  say("NOT PASSED, nothing was packed");
  process.exit(1);
}

const schoolFile = `schools/${schoolId}/school.json`;
const text = readFileSync(schoolFile, "utf8");
const { readyMap } = JSON.parse(text);
if (readyMap === undefined) throw new Error(`${schoolFile} has no readyMap yet: see docs/ROLLOUT.md, "Where the finished maps live"`);
mkdirSync(FOLDER, { recursive: true });
const packed = join(FOLDER, "packed.tar.gz");
const { status, stderr } = spawnSync("tar", ["-C", "public/schools", "-czf", packed, ...FINISHED.map((name) => `${schoolId}/${name}`)], { encoding: "utf8", env: { ...process.env, COPYFILE_DISABLE: "1" } });
if (status !== 0) throw new Error(`tar failed: ${stderr.trim()}`);
const next = nextReadyMap(readyMap, { schoolId, sha256: createHash("sha256").update(readFileSync(packed)).digest("hex") });
const archive = join(FOLDER, next.file);
renameSync(packed, archive);
writeFileSync(schoolFile, withReadyMap(text, readyMap, next));
say(`${archive} is ready and ${schoolFile} names it; nothing was uploaded`);
say(`ask the user, then: gh release create ${next.tag} ${archive} -R ${next.repository} --title "Finished map ${next.tag}"`);
