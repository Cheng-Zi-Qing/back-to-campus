import { readFileSync, readdirSync } from "node:fs";
import { newestYear, oldViews } from "./evidenceAge.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm evidence <school>");
const folder = `schools/${schoolId}`;
const files = ["school.json", ...readdirSync(`${folder}/references`).filter((file) => file.endsWith(".md")).map((file) => `references/${file}`)];
const texts = files.map((file) => ({ file, text: readFileSync(`${folder}/${file}`, "utf8") }));
const newest = newestYear(texts.map(({ text }) => text));
const found = texts.map(({ file, text }) => ({ file, views: [...new Map(oldViews(text, newest).map((view) => [`${view.spot} ${view.heading}`, view])).values()] })).filter(({ views }) => views.length > 0);
const total = found.reduce((sum, { views }) => sum + views.length, 0);
process.stdout.write(`${total} views rest on old pictures; open each, use the newest date Street View offers nearby, or add "nothing newer" after the date\n`);
for (const { file, views } of found) {
  process.stdout.write(`\n${file}\n`);
  for (const { year, spot, heading } of views) process.stdout.write(`  ${year}  https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${spot}&heading=${heading}\n`);
}
process.exitCode = total === 0 ? 0 : 1;
