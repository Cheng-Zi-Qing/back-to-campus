import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { BEHIND, hungOn, worn } from "./cloth";
import type { Held, Kind } from "./cloth";
import { evenedNormals } from "./clothNormals";
import { SHORTS_BEHIND, skinBehind } from "./layers";
import { letteringOn } from "./lettering";
import { skinned } from "./loft";
import type { Weights } from "./loft";
import { BONES, SKULL } from "./skeleton";
import type { Bone } from "./skeleton";
import { CLOTH_FROM } from "./swungCloth";

type Piece = Readonly<{ places: readonly number[]; held: readonly (readonly number[])[]; faces: Readonly<Partial<Record<string, readonly number[]>>> }>;
export type DressedBody = Readonly<{ rounding: number; sharesOf: number; pieces: Readonly<Record<"skin" | "socks" | "shorts" | "shirt", Piece>> }>;
type Dyes = Readonly<{ skin: number; shirt: number; shorts: number; sock: number; stripe: number; side: number; rib: number; print: number }>;
export type Points = Readonly<{ places: readonly Vector3[]; bones: readonly Weights[]; normals: readonly Vector3[] }>;
type Sewn = Readonly<{ kind: Kind; from?: number; own: number; linedAt?: (place: Vector3) => boolean; behind?: () => number }>;

const PRINT = ["I", "O", "W", "A"] as const;
const PRINT_HIGH = 0.07;
const PRINT_AT = { chest: 1.32, back: 1.35 } as const;
const IN_HELMET = 1.62 + SKULL.up;
const IN_THE_ARMPIT = { from: 1.24, to: 1.4, inner: 0.13, outer: 0.225 } as const;
export const isDeepUnderShirt = ({ x, y }: Vector3): boolean => y > IN_THE_ARMPIT.from && y < IN_THE_ARMPIT.to && Math.abs(x) > IN_THE_ARMPIT.inner && Math.abs(x) < IN_THE_ARMPIT.outer;
const LINING = { inside: 0.0025, light: 0.42 } as const;
const SEEN_INSIDE = { shorts: ({ y }: Vector3): boolean => y < 0.7, shirt: ({ x, y }: Vector3): boolean => y < 0.97 || y > 1.48 || Math.abs(x) > 0.235 } as const;

export const weightsOf = (own: readonly number[], sharesOf: number): Weights => Array.from({ length: own.length / 2 }, (_, slot) => [requirePresent(BONES[own[slot * 2] ?? 0], "bone"), (own[slot * 2 + 1] ?? 0) / sharesOf] as const);

export function pointsOf({ rounding, sharesOf }: DressedBody, { places, held, faces }: Piece, isCloth = true): Points {
  const at = held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / rounding)));
  const bones = held.map((own) => weightsOf(own, sharesOf));
  const every = Object.values(faces).flatMap((own) => own ?? []);
  const whole = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at.flatMap((place) => place.toArray()), 3)).setIndex(every);
  whole.computeVertexNormals();
  const own = Float32Array.from(whole.getAttribute("normal").array);
  const normals = isCloth ? evenedNormals(own, every) : own;
  return { places: at, bones, normals: at.map((_, index) => new Vector3().fromArray(normals, index * 3)) };
}

const heaviest = (weights: Weights = []): Bone => weights.reduce<Weights[number]>((most, own) => (own[1] > most[1] ? own : most), ["hips", 0])[0];
type Cut = Readonly<{ faces: readonly number[]; dyeOf: (corner: number) => Color; inside?: number; from?: number | undefined; behind?: ((place: Vector3, bone: Bone) => number) | undefined }>;

function cutOut({ places, bones, normals }: Points, { faces, dyeOf, inside, from, behind = () => 0 }: Cut): BufferGeometry {
  const used = [...new Set(faces)];
  const slot = new Map(used.map((corner, index) => [corner, index]));
  const [turned, sign] = inside === undefined ? [faces, 1] : [faces.map((_, index) => faces[index - (index % 3) + ([0, 2, 1][index % 3] ?? 0)] ?? 0), -1];
  const at = used.map((corner) => requirePresent(places[corner], "corner").clone().addScaledVector(requirePresent(normals[corner], "normal"), -(inside ?? 0)));
  const held = new Map(at.map((place, index) => [place, bones[used[index] ?? 0] ?? []]));
  const shape = skinned(at, { colors: used.flatMap((corner) => dyeOf(corner).toArray()), faces: turned.map((corner) => slot.get(corner) ?? 0), bones: (place) => held.get(place) ?? [] });
  shape.setAttribute(BEHIND, new Float32BufferAttribute(used.map((corner) => behind(requirePresent(places[corner], "corner"), heaviest(bones[corner]))), 1));
  if (from !== undefined) hungOn(shape, used.map((corner): Held => [[corner + from, 1]]));
  return shape.setAttribute("normal", new Float32BufferAttribute(used.flatMap((corner) => requirePresent(normals[corner], "normal").clone().multiplyScalar(sign).toArray()), 3));
}

function sewn(points: Points, { faces }: Piece, { dyes, kind, from, own, linedAt, behind }: Sewn & Readonly<{ dyes: Dyes }>): readonly BufferGeometry[] {
  const outer = Object.entries(faces).map(([dye, corners]) => {
    const color = new Color(dye === "own" ? own : dyes[dye as keyof Dyes]);
    return worn(dye === "rib" ? "knit" : kind, cutOut(points, { faces: corners ?? [], dyeOf: () => color, from, behind }));
  });
  if (linedAt === undefined) return outer;
  const dark = new Color(own).multiplyScalar(LINING.light);
  const every = Object.values(faces).flatMap((corners) => corners ?? []);
  const lined = every.filter((_, index) => [0, 1, 2].some((corner) => linedAt(requirePresent(points.places[every[index - (index % 3) + corner] ?? 0], "corner"))));
  return [...outer, worn(kind, cutOut(points, { faces: lined, dyeOf: () => dark, inside: LINING.inside, from, behind }), "in")];
}

function lettered(points: Points, { faces }: Piece, { print, sock }: Dyes): readonly BufferGeometry[] {
  const onto = { places: points.places, faces: Object.values(faces).flatMap((corners) => corners ?? []) };
  const bonesOf = (held: Held): Weights => {
    const shares = new Map<Weights[number][0], number>();
    for (const [corner, part] of held) for (const [bone, share] of points.bones[corner] ?? []) shares.set(bone, (shares.get(bone) ?? 0) + share * part);
    const most = [...shares].toSorted(([, one], [, other]) => other - one).slice(0, 4);
    const whole = most.reduce((sum, [, share]) => sum + share, 0);
    return most.map(([bone, share]) => [bone, share / whole] as const);
  };
  return (["chest", "back"] as const).flatMap((side) => letteringOn(PRINT, { onto, side, middle: PRINT_AT[side], high: PRINT_HIGH, color: print, edge: sock, bones: bonesOf })).map((part) => worn("print", part));
}

export function dressed(body: DressedBody, dyes: Dyes): readonly BufferGeometry[] {
  const { skin, socks, shorts, shirt } = body.pieces;
  const [flesh, cloth] = [pointsOf(body, skin, false), pointsOf(body, shirt)];
  const skinFaces = Object.values(skin.faces).flatMap((corners) => corners ?? []);
  const cornersAt = (index: number): readonly Vector3[] => [0, 1, 2].map((corner) => requirePresent(flesh.places[skinFaces[index - (index % 3) + corner] ?? 0], "corner"));
  const seen = skinFaces.filter((_, index) => cornersAt(index).every(({ y }) => y < IN_HELMET) && !cornersAt(index).every(isDeepUnderShirt));
  const bare = new Color(dyes.skin);
  return [
    worn("skin", cutOut(flesh, { faces: seen, dyeOf: () => bare, behind: skinBehind })),
    ...sewn(pointsOf(body, socks), socks, { dyes, kind: "knit", own: dyes.sock }),
    ...sewn(pointsOf(body, shorts), shorts, { dyes, kind: "shorts", from: CLOTH_FROM.shorts, own: dyes.shorts, linedAt: SEEN_INSIDE.shorts, behind: () => SHORTS_BEHIND }),
    ...sewn(cloth, shirt, { dyes, kind: "draped", from: CLOTH_FROM.shirt, own: dyes.shirt, linedAt: SEEN_INSIDE.shirt }),
    ...lettered(cloth, shirt, dyes),
  ];
}
