import * as fc from "fast-check";
import { Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createFutureHelmet } from "./futureHelmet";
import { EYES, MIDDLE } from "./helmetShell";
import { GLASSES, HELMET_STYLES, LIGHT_LINES, STYLE_RANGES } from "./helmetStyle";
import type { HelmetStyle } from "./helmetStyle";
import { BEHIND, JOINT, SKULL } from "./skeleton";

const ROOM = 0.008;
const OUTWARD_AT_LEAST = 0.97;
const share = ([min, max]: readonly [number, number]): fc.Arbitrary<number> => fc.double({ min, max, noNaN: true });
const whole = ([min, max]: readonly [number, number]): fc.Arbitrary<number> => fc.integer({ min, max });
const styles: fc.Arbitrary<HelmetStyle> = fc.record({
  glass: fc.constantFrom(...GLASSES), lights: fc.subarray([...LIGHT_LINES]), tail: share(STYLE_RANGES.tail), jaw: share(STYLE_RANGES.jaw), bars: whole(STYLE_RANGES.bars), stripes: whole(STYLE_RANGES.stripes), fins: whole(STYLE_RANGES.fins), vents: whole(STYLE_RANGES.vents), gloss: share(STYLE_RANGES.gloss), glow: share(STYLE_RANGES.glow),
  shell: fc.constant(0), mirror: fc.constant(0), light: fc.constant(0), metal: fc.constant(0), accent: fc.constant(0),
});

function partOf(style: HelmetStyle, name: string, helmet = createFutureHelmet(style)): Readonly<{ places: readonly Vector3[]; normals: readonly Vector3[] }> {
  const part = helmet.getObjectByName(name);
  if (!(part instanceof Mesh)) return { places: [], normals: [] };
  const read = (attribute: string): readonly Vector3[] => { const spots = part.geometry.getAttribute(attribute); return Array.from({ length: spots.count }, (_, index) => new Vector3().fromBufferAttribute(spots, index)); };
  return { places: read("position").map((place) => place.add(new Vector3(0, JOINT.head, BEHIND.head))), normals: read("normal") };
}

function depthInSkull({ x, y, z }: Vector3): number {
  const [, front, back, wide] = SKULL.levels.reduce((best, level) => (Math.abs((level[0] ?? 0) + SKULL.up - y) < Math.abs((best[0] ?? 0) + SKULL.up - y) ? level : best)) as [number, number, number, number];
  return 1 - Math.hypot(x / (wide + ROOM), (z - (front + back) / 2) / ((back - front) / 2 + ROOM));
}

const outward = ({ places, normals }: ReturnType<typeof partOf>): number => places.filter((place, index) => (normals[index]?.dot(place.clone().sub(new Vector3(0, EYES, MIDDLE))) ?? 0) > 0).length / places.length;

describe("the helmet that can be adjusted", () => {
  it("leaves room for the head whatever is set", async () => {
    await fc.assert(fc.property(styles, (style) => {
      const helmet = createFutureHelmet(style);
      const inside = ["glass", "panels"].flatMap((name) => partOf(style, name, helmet).places).filter((place) => place.y > EYES - 0.1 && place.y < EYES + 0.1 && depthInSkull(place) > 0);
      expect(inside).toEqual([]);
    }), { numRuns: 8 });
  });

  it.each(Object.entries(HELMET_STYLES))("turns its glass, seams and side plates outwards: %s", (_, style) => {
    for (const name of ["glass", "seams", "panels"]) expect(outward(partOf({ ...style, fins: 0 }, name)), name).toBeGreaterThan(OUTWARD_AT_LEAST);
  });

  it("has the bars of a football helmet ahead of the glass, as many as chosen", () => {
    const foremost = (bars: number): number => Math.min(...partOf({ ...HELMET_STYLES.racer, bars }, "metal").places.map(({ z }) => z));
    const glass = Math.min(...partOf(HELMET_STYLES.racer, "glass").places.map(({ z }) => z));
    expect(foremost(3)).toBeLessThan(glass - 0.01);
    const corners = [0, 1, 2, 3].map((bars) => partOf({ ...HELMET_STYLES.racer, bars }, "metal").places.length);
    expect(corners).toEqual([...new Set(corners)].sort((one, other) => one - other));
  });

  it("has a light only where one is chosen", () => {
    expect(partOf({ ...HELMET_STYLES.orbit, lights: [] }, "lights").places).toHaveLength(0);
    expect(partOf(HELMET_STYLES.orbit, "lights").places.length).toBeGreaterThan(0);
  });
});
