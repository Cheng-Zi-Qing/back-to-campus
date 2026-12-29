import { Color, ShapeGeometry, Shape, Vector2, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { requirePresent } from "../invariant";
import { hungOn } from "./cloth";
import type { Held } from "./cloth";
import { skinned } from "./loft";
import type { Weights } from "./loft";

type Cloth = Readonly<{ places: readonly Vector3[]; faces: readonly number[] }>;
type Spot = readonly [x: number, y: number];
type Line = readonly Spot[];
type Sewn = Readonly<{ onto: Cloth; side: "chest" | "back"; middle: number; high: number; color: number; edge: number; bones: (held: Held) => Weights }>;

type Letter = Readonly<{ wide: number; lines: readonly Line[] }>;

const GLYPH = { high: 6, apart: 2.3, thick: 1.5, edge: 0.75, bow: 1.1 } as const;
const LETTERS = {
  I: { wide: 2.4, lines: [[[1.2, 6], [1.2, 0]], [[0, 6], [2.4, 6]], [[0, 0], [2.4, 0]]] },
  O: { wide: 4, lines: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]] },
  W: { wide: 6.4, lines: [[[0.7, 6], [1.8, 0], [3.2, 4.2], [4.6, 0], [5.7, 6]], [[-0.2, 6], [1.6, 6]], [[4.8, 6], [6.6, 6]]] },
  A: { wide: 5, lines: [[[0.7, 0], [2.1, 6], [2.9, 6], [4.3, 0]], [[1.3, 2], [3.7, 2]], [[-0.2, 0], [1.6, 0]], [[3.4, 0], [5.2, 0]]] },
} as const satisfies Readonly<Record<string, Letter>>;
export type Lettering = readonly (keyof typeof LETTERS)[];
const LONGEST_EDGE = 0.006;
const ABOVE_CLOTH = { edge: 0.0035, letter: 0.006 } as const;

function strokes(line: Line, thick: number): readonly Shape[] {
  const half = thick / 2;
  const joints = line.map(([x, y]) => new Shape(Array.from({ length: 8 }, (_, corner) => {
    const angle = ((corner + 0.5) / 8) * Math.PI * 2;
    return new Vector2(x + (Math.cos(angle) * half) / Math.cos(Math.PI / 8), y + (Math.sin(angle) * half) / Math.cos(Math.PI / 8));
  })));
  const bars = line.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = requirePresent(line[index], "start of a stroke");
    const across = new Vector2(fromY - y, x - fromX).setLength(half);
    return new Shape([new Vector2(fromX - across.x, fromY - across.y), new Vector2(x - across.x, y - across.y), new Vector2(x + across.x, y + across.y), new Vector2(fromX + across.x, fromY + across.y)]);
  });
  return [...joints, ...bars];
}

const PATCH = 0.02;
const patchOf = (place: number): number => Math.floor(place / PATCH);
type Face = Readonly<{ corners: readonly [Vector3, Vector3, Vector3]; names: readonly [number, number, number] }>;
type Under = Readonly<{ z: number; held: Held }>;

function byPatch(faces: readonly Face[]): (x: number, y: number) => readonly Face[] {
  const patches = new Map<string, Face[]>();
  for (const face of faces) {
    const [xs, ys] = [face.corners.map(({ x }) => patchOf(x)), face.corners.map(({ y }) => patchOf(y))];
    for (let column = Math.min(...xs); column <= Math.max(...xs); column++) {
      for (let row = Math.min(...ys); row <= Math.max(...ys); row++) patches.set(`${column},${row}`, [...(patches.get(`${column},${row}`) ?? []), face]);
    }
  }
  return (x, y) => patches.get(`${patchOf(x)},${patchOf(y)}`) ?? [];
}

type Reach = Readonly<{ sign: number; middle: number; high: number }>;

function clothUnder({ places, faces }: Cloth, { sign, middle, high }: Reach): (x: number, y: number) => Under {
  const near = Array.from({ length: faces.length / 3 }, (_, face): Face => {
    const names = [faces[face * 3] ?? 0, faces[face * 3 + 1] ?? 0, faces[face * 3 + 2] ?? 0] as const;
    return { names, corners: names.map((name) => requirePresent(places[name], "corner of the cloth")) as unknown as Face["corners"] };
  }).filter(({ corners }) => corners.every(({ z }) => z * sign > 0) && corners.some(({ y }) => Math.abs(y - middle) < high));
  const facesNear = byPatch(near);
  return (x, y) => facesNear(x, y).reduce<Under>((nearest, { corners: [a, b, c], names }) => {
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-12) return nearest;
    const second = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area;
    const third = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
    if (second < 0 || third < 0 || second + third > 1) return nearest;
    const z = a.z + (b.z - a.z) * second + (c.z - a.z) * third;
    return sign * z <= sign * nearest.z ? nearest : { z, held: [[names[0], 1 - second - third], [names[1], second], [names[2], third]] };
  }, { z: 0, held: [] });
}

export function letteringOn(word: Lettering, { onto, side, middle, high, color, edge, bones }: Sewn): readonly BufferGeometry[] {
  const scale = high / (GLYPH.high + GLYPH.thick);
  const sign = side === "back" ? 1 : -1;
  const startOf = (place: number): number => word.slice(0, place).reduce((sum, letter) => sum + LETTERS[letter].wide + GLYPH.apart, 0);
  const whole = startOf(word.length) - GLYPH.apart;
  const under = clothUnder(onto, { sign, middle, high });
  const layer = (thick: number, { dyed, above }: Readonly<{ dyed: number; above: number }>): BufferGeometry => {
    const shapes = word.flatMap((letter, place) => LETTERS[letter].lines.flatMap((line: Line) => strokes(line.map(([x, y]): Spot => [x + startOf(place) - whole / 2, y - GLYPH.high / 2]), thick)));
    const at = new TessellateModifier(LONGEST_EDGE / scale, 6).modify(new ShapeGeometry(shapes)).getAttribute("position");
    const { r, g, b } = new Color(dyed);
    const spots = Array.from({ length: at.count }, (_, index) => {
      const bowed = at.getY(index) - GLYPH.bow * ((at.getX(index) * 2) / whole) ** 2;
      const [x, y] = [sign * at.getX(index) * scale, middle + bowed * scale];
      const { z, held } = under(x, y);
      return { place: new Vector3(x, y, z + sign * above), held };
    });
    const heldBy = new Map(spots.map(({ place, held }) => [place, held]));
    return hungOn(skinned(spots.map(({ place }) => place), { colors: spots.flatMap(() => [r, g, b]), faces: spots.map((_, index) => index), bones: (place) => bones(heldBy.get(place) ?? []) }), spots.map(({ held }) => held));
  };
  return [layer(GLYPH.thick + GLYPH.edge, { dyed: edge, above: ABOVE_CLOTH.edge }), layer(GLYPH.thick, { dyed: color, above: ABOVE_CLOTH.letter })];
}
