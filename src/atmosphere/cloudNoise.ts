import { Data3DTexture, LinearFilter, RepeatWrapping, RGFormat, UnsignedByteType } from "three";
import type { Random } from "../random";

const BILLOW_OCTAVES = [4, 8, 16] as const;
const CELL_OCTAVES = [4, 8] as const;

export function createCloudNoise(size: number, random: Random): Data3DTexture {
  const texture = new Data3DTexture(cloudNoiseTexels(size, random), size, size, size);
  texture.format = RGFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.wrapR = RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

export function cloudNoiseTexels(size: number, random: Random): Uint8Array<ArrayBuffer> {
  const billows = normalized(layered(size, BILLOW_OCTAVES.map((period) => smoothLattice(period, random))));
  const cells = normalized(layered(size, CELL_OCTAVES.map((period) => cellLattice(period, random))));
  const texels = new Uint8Array(size ** 3 * 2);
  billows.forEach((value, index) => {
    texels[index * 2] = value * 255;
    texels[index * 2 + 1] = (1 - (cells[index] ?? 0)) * 255;
  });
  return texels;
}

type Field = (x: number, y: number, z: number) => number;

function layered(size: number, octaves: readonly Field[]): Float32Array {
  const values = new Float32Array(size ** 3);
  for (let index = 0; index < values.length; index++) {
    const [x, y, z] = [(index % size) / size, (Math.floor(index / size) % size) / size, Math.floor(index / size / size) / size];
    values[index] = octaves.reduce((sum, octave, order) => sum + octave(x, y, z) * 0.5 ** order, 0);
  }
  return values;
}

function normalized(values: Float32Array): Float32Array {
  const [low, high] = values.reduce<readonly [number, number]>(([min, max], value) => [Math.min(min, value), Math.max(max, value)], [Infinity, -Infinity]);
  return values.map((value) => (value - low) / (high - low));
}

function smoothLattice(period: number, random: Random): Field {
  const corners = Float32Array.from({ length: period ** 3 }, () => random());
  const corner = (x: number, y: number, z: number): number => corners[(x % period) + (y % period) * period + (z % period) * period * period] ?? 0;
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
  return (x, y, z) => {
    const [px, py, pz] = [x * period, y * period, z * period];
    const [cx, cy, cz] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    const [tx, ty, tz] = [ease(px - cx), ease(py - cy), ease(pz - cz)];
    const row = (dy: number, dz: number): number => mix(corner(cx, cy + dy, cz + dz), corner(cx + 1, cy + dy, cz + dz), tx);
    return mix(mix(row(0, 0), row(1, 0), ty), mix(row(0, 1), row(1, 1), ty), tz);
  };
}

function cellLattice(period: number, random: Random): Field {
  const seeds = Float32Array.from({ length: period ** 3 * 3 }, () => random());
  const wrap = (value: number): number => (value + period) % period;
  return (x, y, z) => {
    const [px, py, pz] = [x * period, y * period, z * period];
    const [cx, cy, cz] = [Math.floor(px), Math.floor(py), Math.floor(pz)];
    let nearest = Infinity;
    for (let neighbour = 0; neighbour < 27; neighbour++) {
      const [ix, iy, iz] = [cx + (neighbour % 3) - 1, cy + (Math.floor(neighbour / 3) % 3) - 1, cz + Math.floor(neighbour / 9) - 1];
      const at = (wrap(ix) + wrap(iy) * period + wrap(iz) * period * period) * 3;
      const distance = Math.hypot(ix + (seeds[at] ?? 0) - px, iy + (seeds[at + 1] ?? 0) - py, iz + (seeds[at + 2] ?? 0) - pz);
      nearest = Math.min(nearest, distance);
    }
    return Math.min(1, nearest);
  };
}
