import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { layersOf } from "./clothMeasures.mjs";

const [SKY, THROUGH] = [[205, 215, 225], [255, 0, 200]];
const CHUNK_SUMS = Int32Array.from({ length: 256 }, (_, value) => { let sum = value; for (let bit = 0; bit < 8; bit++) sum = sum & 1 ? (sum >>> 1) ^ 0xedb88320 : sum >>> 1; return sum; });
const sumOf = (bytes) => { let sum = -1; for (const byte of bytes) sum = CHUNK_SUMS[(sum ^ byte) & 255] ^ (sum >>> 8); return (sum ^ -1) >>> 0; };
function chunk(name, own) {
  const named = Buffer.concat([Buffer.from(name), own]);
  const [long, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  long.writeUInt32BE(own.length);
  sum.writeUInt32BE(sumOf(named));
  return Buffer.concat([long, named, sum]);
}

export function paintMoment(file, { shape, view, colorOf }) {
  const { frame, nearest, nearestFace, isThrough } = layersOf(shape, view);
  const { wide, high } = frame;
  const rows = Buffer.alloc((wide * 3 + 1) * high);
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
    const pixel = (high - 1 - y) * wide + x;
    const slope = x + 1 < wide && nearest[pixel + 1] < 9 && nearest[pixel] < 9 ? Math.max(-1, Math.min(1, (nearest[pixel + 1] - nearest[pixel]) / 0.006)) : 0;
    const color = nearestFace[pixel] < 0 ? SKY : isThrough(pixel) > 0 ? THROUGH : colorOf(nearestFace[pixel]).map((value) => Math.max(0, Math.min(255, value * (1 - 0.35 * slope))));
    color.forEach((value, channel) => { rows[y * (wide * 3 + 1) + 1 + x * 3 + channel] = value; });
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0); head.writeUInt32BE(high, 4); head[8] = 8; head[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]));
}
