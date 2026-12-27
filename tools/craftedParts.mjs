import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "vite";

export const startLoader = () => createServer({ configFile: false, assetsInclude: ["**/*.i16"], server: { middlewareMode: true, hmr: false, ws: false }, logLevel: "silent", appType: "custom", optimizeDeps: { noDiscovery: true } });

export function readSchool(schoolId) {
  const folder = `public/schools/${schoolId}`;
  const bytes = readFileSync(`${folder}/terrain.i16`);
  return { map: JSON.parse(readFileSync(`${folder}/map.json`, "utf8")), terrain: new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)) };
}

export function inSets({ name, parts, ...rest }) {
  if (parts === undefined) return [{ name, ...rest }];
  if (parts instanceof Map) return [{ name, parts }];
  if (Array.isArray(parts) && parts.every((set) => set instanceof Map)) return parts.map((set, index) => ({ name: `${name} ${index + 1}`, parts: set }));
  return [{ name, skipped: `${name}: its parts are not listed by material`, isBroken: true }];
}

export function builtOrSkipped(name, build, { heightAt, buildings }) {
  try {
    return { name, parts: build(heightAt, buildings) };
  } catch (error) {
    return { name, skipped: `${name}: ${error.message}`, isBroken: build.length === 0 };
  }
}

const lettersOf = (text) => text.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
export const isCalled = (name, wanted) => name.toLowerCase().includes(wanted.toLowerCase()) || (lettersOf(wanted) !== "" && lettersOf(name).includes(lettersOf(wanted)));
export const brokenAmong = (built) => built.filter(({ isBroken }) => isBroken);

export async function loadCrafted(load, schoolId, heightAt) {
  const { map: { buildings } } = readSchool(schoolId);
  const home = `schools/${schoolId}/landmarks`;
  const files = readdirSync(home, { withFileTypes: true }).filter((file) => file.isFile() && file.name.endsWith(".ts") && !file.name.endsWith(".test.ts") && file.name !== "index.ts").map(({ name }) => name);
  const modules = await Promise.all(files.map(async (name) => ({ name, module: await load(`/${home}/${name}`) })));
  const built = modules.flatMap(({ name, module }) => Object.entries(module).filter(([key, value]) => key.startsWith("build") && typeof value === "function").map(([key, build]) => builtOrSkipped(`${name} ${key}`, build, { heightAt, buildings }))).flatMap(inSets);
  const extra = modules.flatMap(({ module }) => (module.ENTRANCE_DOORS === undefined ? [] : [...module.ENTRANCE_DOORS.values()].flat()));
  const isRing = (ring) => Array.isArray(ring) && Array.isArray(ring[0]) && typeof ring[0][0] === "number";
  const walls = modules.flatMap(({ module }) => Object.entries(module).filter(([key]) => /walls$/i.test(key)).flatMap(([, value]) => (Array.isArray(value) ? value.filter(isRing) : [])));
  const isDeck = (deck) => Array.isArray(deck?.points) && typeof deck.width === "number";
  const decks = modules.flatMap(({ module }) => Object.entries(module).filter(([key]) => /decks$/i.test(key)).flatMap(([, value]) => (Array.isArray(value) ? value.filter(isDeck) : [])));
  return { built, extra, walls, decks };
}
