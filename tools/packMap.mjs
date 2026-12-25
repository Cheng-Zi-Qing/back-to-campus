import { createHash } from "node:crypto";

const FORMAT = "3";

export function packHeights(levels, columns) {
  const steps = levels.map((level, index) => {
    const left = index % columns === 0 ? 0 : levels[index - 1];
    const above = index < columns ? 0 : levels[index - columns];
    const corner = index % columns === 0 || index < columns ? 0 : levels[index - columns - 1];
    return level - left - above + corner;
  });
  const packed = new Uint8Array(levels.length * 2);
  steps.forEach((step, index) => {
    const folded = (step << 1) ^ (step >> 15);
    packed[index] = folded & 0xff;
    packed[levels.length + index] = (folded >> 8) & 0xff;
  });
  return packed;
}

export function onlyAtBuildings(levels, { area, columns, buildings, margin }) {
  const kept = new Int16Array(levels.length);
  const rows = levels.length / columns;
  for (const { ring } of buildings) {
    const [across, along] = [ring.map(([x]) => x - area.west), ring.map(([, z]) => z - area.north)];
    const [first, last] = [Math.max(0, Math.floor(Math.min(...across)) - margin), Math.min(columns, Math.ceil(Math.max(...across)) + margin + 1)];
    for (let row = Math.max(0, Math.floor(Math.min(...along)) - margin); row <= Math.min(rows - 1, Math.ceil(Math.max(...along)) + margin); row++) {
      kept.set(levels.subarray(row * columns + first, row * columns + last), row * columns + first);
    }
  }
  return kept;
}

export function mapVersion(files) {
  const hash = createHash("sha256").update(FORMAT);
  for (const { name, bytes } of files) hash.update(`\n${name} ${bytes.length}\n`).update(bytes);
  return hash.digest("hex").slice(0, 12);
}
