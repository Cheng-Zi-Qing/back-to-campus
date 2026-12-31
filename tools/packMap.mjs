import { createHash } from "node:crypto";
import { constants, gzipSync } from "node:zlib";
import { groupOf, groupStarts, GROUPS, HEADER_BYTES, writeGroupSizes } from "../src/world/packedHeights.ts";

const FORMAT = "6";
const HALF_CELL = 0.5;
const WAYS_TO_SQUEEZE = [constants.Z_DEFAULT_STRATEGY, constants.Z_RLE].map((strategy) => ({ level: 9, memLevel: 9, strategy }));

export function packHeights(levels, columns) {
  const steps = levels.map((level, index) => {
    const left = index % columns === 0 ? 0 : levels[index - 1];
    const above = index < columns ? 0 : levels[index - columns];
    const corner = index % columns === 0 || index < columns ? 0 : levels[index - columns - 1];
    return level - left - above + corner;
  });
  const folded = Uint16Array.from(steps, (step) => (step << 1) ^ (step >> 15));
  const groups = Uint8Array.from(folded, (_, index) => groupOf(folded, index, columns));
  const packed = new Uint8Array(HEADER_BYTES + levels.length * 2);
  const sizes = new Array(GROUPS).fill(0);
  for (const group of groups) sizes[group]++;
  writeGroupSizes(packed, sizes);
  const next = groupStarts(packed);
  folded.forEach((step, index) => {
    const place = HEADER_BYTES + next[groups[index]]++;
    packed[place] = step & 0xff;
    packed[levels.length + place] = step >> 8;
  });
  return packed;
}

export function squeezedHeights(levels, columns) {
  const packed = packHeights(levels, columns);
  return WAYS_TO_SQUEEZE.map((way) => gzipSync(packed, way)).reduce((smallest, squeezed) => (squeezed.length < smallest.length ? squeezed : smallest));
}

const distanceTo = ([ax, az], [bx, bz], x, z) => {
  const share = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
  return Math.max(Math.abs(x - ax - (bx - ax) * share), Math.abs(z - az - (bz - az) * share));
};

function isOnBuilding(ring, x, z, margin) {
  const sides = ring.map((from, index) => [from, ring[(index + 1) % ring.length]]);
  const crossed = sides.filter(([from, to]) => from[1] > z !== to[1] > z && x < ((to[0] - from[0]) * (z - from[1])) / (to[1] - from[1]) + from[0]);
  return crossed.length % 2 === 1 || sides.some(([from, to]) => distanceTo(from, to, x, z) <= margin + HALF_CELL);
}

export function onlyAtBuildings(levels, { area, columns, buildings, margin }) {
  const kept = new Int16Array(levels.length);
  const rows = levels.length / columns;
  const inside = (value, count) => Math.min(count - 1, Math.max(0, value));
  for (const { ring } of buildings) {
    const [across, along] = [ring.map(([x]) => x - area.west), ring.map(([, z]) => z - area.north)];
    const [first, last] = [Math.floor(Math.min(...across)) - margin, Math.ceil(Math.max(...across)) + margin];
    for (let row = Math.floor(Math.min(...along)) - margin; row <= Math.ceil(Math.max(...along)) + margin; row++) {
      for (let column = first; column <= last; column++) {
        if (!isOnBuilding(ring, area.west + column + 0.5, area.north + row + 0.5, margin)) continue;
        const cell = inside(row, rows) * columns + inside(column, columns);
        kept[cell] = levels[cell];
      }
    }
  }
  return kept;
}

export function mapVersion(files) {
  const hash = createHash("sha256").update(FORMAT);
  for (const { name, bytes } of files) hash.update(`\n${name} ${bytes.length}\n`).update(bytes);
  return hash.digest("hex").slice(0, 12);
}
