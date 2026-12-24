import { existsSync, readFileSync, readdirSync } from "node:fs";
import { guessedSides } from "./photoSides.mjs";
import { fourSides, streetViewLink } from "./streetView.mjs";

const [schoolId, count = "10"] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm photos <school> [how many]");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const { center } = readJson(`schools/${schoolId}/school.json`);
const { buildings } = readJson(`public/schools/${schoolId}/map.json`);
const isSaved = (id, side) => existsSync(`data/raw/photos/${schoolId}/${id}`) && readdirSync(`data/raw/photos/${schoolId}/${id}`).some((file) => file.startsWith(`${side}.`));

const wanted = readJson(`schools/${schoolId}/places.json`).places.flatMap(({ id, name, osm }) => {
  const checklist = `schools/${schoolId}/references/${id}.md`;
  const ring = buildings.find((building) => building.id === osm?.id)?.ring;
  if (!existsSync(checklist) || ring === undefined) return [];
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  const views = fourSides({ west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) });
  return guessedSides(readFileSync(checklist, "utf8")).filter(({ side }) => !isSaved(id, side)).map(({ side, parts }) => ({ id, name, side, parts, view: views.find((view) => view.name === side) }));
}).toSorted((a, b) => b.parts - a.parts);
process.stdout.write(`${wanted.length} sides are guessed; the ${Math.min(Number(count), wanted.length)} where a photo helps most:\n`);
for (const { id, name, side, parts, view } of wanted.slice(0, Number(count))) process.stdout.write(`\n${name}, ${side} side, ${parts} guessed parts\n  ${streetViewLink(view, center)}\n  save as data/raw/photos/${schoolId}/${id}/${side}.jpg\n`);
