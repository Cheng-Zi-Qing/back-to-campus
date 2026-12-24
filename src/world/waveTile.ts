import { randomBetween } from "../random";
import type { Random } from "../random";

export type WaveTile = Readonly<{ size: number; heights: Float32Array; slopesX: Float32Array; slopesZ: Float32Array }>;
export type WaveSpectrum = Readonly<{ size: number; longest: number; shortest: number; spread: number; sharpness: number }>;
type Field = { real: Float64Array; imaginary: Float64Array };

export function createWaveTile({ size, longest, shortest, spread, sharpness }: WaveSpectrum, random: Random): WaveTile {
  const field: Field = { real: new Float64Array(size * size), imaginary: new Float64Array(size * size) };
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, z] = [signedFrequency(column, size), signedFrequency(row, size)];
      const cycles = Math.hypot(x, z);
      if (cycles < longest || cycles > shortest) continue;
      const downwind = Math.max(0, x / cycles) ** spread;
      const strength = (downwind / cycles ** 2) * Math.sqrt(-2 * Math.log(1 - random()));
      const phase = randomBetween(random, 0, Math.PI * 2);
      field.real[row * size + column] = strength * Math.cos(phase);
      field.imaginary[row * size + column] = strength * Math.sin(phase);
    }
  }
  transformRows(field, size);
  transpose(field, size);
  transformRows(field, size);
  transpose(field, size);
  return measureSlopes(sharpen(field.real, sharpness), size);
}

const signedFrequency = (index: number, size: number): number => (index < size / 2 ? index : index - size);

function sharpen(heights: Float64Array, sharpness: number): Float32Array {
  const deviation = Math.sqrt(heights.reduce((sum, height) => sum + height * height, 0) / heights.length) || 1;
  const crests = Float32Array.from(heights, (height) => Math.exp((height / deviation) * sharpness));
  const mean = crests.reduce((sum, crest) => sum + crest, 0) / crests.length;
  return crests.map((crest) => crest - mean);
}

function measureSlopes(heights: Float32Array, size: number): WaveTile {
  const at = (column: number, row: number): number => heights[((row + size) % size) * size + ((column + size) % size)] ?? 0;
  const slopesX = heights.map((_, index) => at((index % size) + 1, Math.floor(index / size)) - at((index % size) - 1, Math.floor(index / size)));
  const slopesZ = heights.map((_, index) => at(index % size, Math.floor(index / size) + 1) - at(index % size, Math.floor(index / size) - 1));
  const steepness = Math.sqrt(slopesX.reduce((sum, slope, index) => sum + slope ** 2 + (slopesZ[index] ?? 0) ** 2, 0) / heights.length) || 1;
  return { size, heights, slopesX: slopesX.map((slope) => slope / steepness), slopesZ: slopesZ.map((slope) => slope / steepness) };
}

function transpose({ real, imaginary }: Field, size: number): void {
  for (const values of [real, imaginary]) {
    for (let row = 0; row < size; row++) {
      for (let column = row + 1; column < size; column++) {
        const [a, b] = [row * size + column, column * size + row];
        [values[a], values[b]] = [values[b] ?? 0, values[a] ?? 0];
      }
    }
  }
}

function transformRows(field: Field, size: number): void {
  for (let row = 0; row < size; row++) transformLine(field, row * size, size);
}

function transformLine({ real, imaginary }: Field, start: number, size: number): void {
  for (let index = 1, mirrored = 0; index < size; index++) {
    let bit = size >> 1;
    for (; (mirrored & bit) !== 0; bit >>= 1) mirrored ^= bit;
    mirrored ^= bit;
    if (index >= mirrored) continue;
    for (const values of [real, imaginary]) [values[start + index], values[start + mirrored]] = [values[start + mirrored] ?? 0, values[start + index] ?? 0];
  }
  for (let span = 2; span <= size; span *= 2) {
    for (let offset = 0; offset < size; offset++) {
      if ((offset & (span / 2)) !== 0) continue;
      const angle = (2 * Math.PI * (offset % span)) / span;
      const [low, high] = [start + offset, start + offset + span / 2];
      const [highReal, highImaginary] = [real[high] ?? 0, imaginary[high] ?? 0];
      const turnedReal = highReal * Math.cos(angle) - highImaginary * Math.sin(angle);
      const turnedImaginary = highReal * Math.sin(angle) + highImaginary * Math.cos(angle);
      const [lowReal, lowImaginary] = [real[low] ?? 0, imaginary[low] ?? 0];
      real[high] = lowReal - turnedReal;
      imaginary[high] = lowImaginary - turnedImaginary;
      real[low] = lowReal + turnedReal;
      imaginary[low] = lowImaginary + turnedImaginary;
    }
  }
}
