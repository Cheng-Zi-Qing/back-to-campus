import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { worn } from "./cloth";
import type { Kind } from "./cloth";
import { letteringOn } from "./lettering";
import { skinned } from "./loft";
import type { Weights } from "./loft";
import { BONES, SKULL } from "./skeleton";

type Piece = Readonly<{ places: readonly number[]; held: readonly (readonly number[])[]; faces: Readonly<Partial<Record<string, readonly number[]>>> }>;
export type DressedBody = Readonly<{ rounding: number; sharesOf: number; pieces: Readonly<Record<"skin" | "socks" | "shorts" | "shirt", Piece>> }>;
type Dyes = Readonly<{ skin: number; shirt: number; shorts: number; sock: number; stripe: number; side: number; rib: number; print: number }>;
type Points = Readonly<{ places: readonly Vector3[]; bones: readonly Weights[]; normals: readonly Vector3[] }>;
type Sewn = Readonly<{ kind: Kind; own: number; linedAt?: (place: Vector3) => boolean }>;

const PRINT = ["I", "O", "W", "A"] as const;
const PRINT_HIGH = 0.07;
const PRINT_AT = { chest: 1.32, back: 1.35 } as const;
const IN_HELMET = 1.62 + SKULL.up;
const LINING = { inside: 0.0025, light: 0.42 } as const;
const SEEN_INSIDE = { shorts: ({ y }: Vector3): boolean => y < 0.7, shirt: ({ x, y }: Vector3): boolean => y < 0.97 || y > 1.48 || Math.abs(x) > 0.235 } as const;
const NEAR = 0.06;
const NEIGHBORS = 4;
const TOUCHING = 0.001;

function pointsOf({ rounding, sharesOf }: DressedBody, { places, held, faces }: Piece): Points {
  const at = held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / rounding)));
  const bones = held.map((own): Weights => Array.from({ length: own.length / 2 }, (_, slot) => [requirePresent(BONES[own[slot * 2] ?? 0], "bone"), (own[slot * 2 + 1] ?? 0) / sharesOf] as const));
  const whole = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at.flatMap((place) => place.toArray()), 3)).setIndex(Object.values(faces).flatMap((own) => own ?? []));
  whole.computeVertexNormals();
  return { places: at, bones, normals: at.map((_, index) => new Vector3().fromBufferAttribute(whole.getAttribute("normal"), index)) };
}

type Cut = Readonly<{ faces: readonly number[]; dyeOf: (corner: number) => Color; inside?: number }>;

function cutOut({ places, bones, normals }: Points, { faces, dyeOf, inside }: Cut): BufferGeometry {
  const used = [...new Set(faces)];
  const slot = new Map(used.map((corner, index) => [corner, index]));
  const [turned, sign] = inside === undefined ? [faces, 1] : [faces.map((_, index) => faces[index - (index % 3) + ([0, 2, 1][index % 3] ?? 0)] ?? 0), -1];
  const at = used.map((corner) => requirePresent(places[corner], "corner").clone().addScaledVector(requirePresent(normals[corner], "normal"), -(inside ?? 0)));
  const held = new Map(at.map((place, index) => [place, bones[used[index] ?? 0] ?? []]));
  const shape = skinned(at, { colors: used.flatMap((corner) => dyeOf(corner).toArray()), faces: turned.map((corner) => slot.get(corner) ?? 0), bones: (place) => held.get(place) ?? [] });
  return shape.setAttribute("normal", new Float32BufferAttribute(used.flatMap((corner) => requirePresent(normals[corner], "normal").clone().multiplyScalar(sign).toArray()), 3));
}

function sewn(points: Points, { faces }: Piece, { dyes, kind, own, linedAt }: Sewn & Readonly<{ dyes: Dyes }>): readonly BufferGeometry[] {
  const outer = Object.entries(faces).map(([dye, corners]) => {
    const color = new Color(dye === "own" ? own : dyes[dye as keyof Dyes]);
    return worn(dye === "rib" ? "knit" : kind, cutOut(points, { faces: corners ?? [], dyeOf: () => color }));
  });
  if (linedAt === undefined) return outer;
  const dark = new Color(own).multiplyScalar(LINING.light);
  const every = Object.values(faces).flatMap((corners) => corners ?? []);
  const lined = every.filter((_, index) => [0, 1, 2].some((corner) => linedAt(requirePresent(points.places[every[index - (index % 3) + corner] ?? 0], "corner"))));
  return [...outer, worn(kind, cutOut(points, { faces: lined, dyeOf: () => dark, inside: LINING.inside }))];
}

function lettered(points: Points, { faces }: Piece, { print, sock }: Dyes): readonly BufferGeometry[] {
  const cloth = cutOut(points, { faces: Object.values(faces).flatMap((corners) => corners ?? []), dyeOf: () => new Color(print) });
  const chest = points.places.map((place, index) => ({ place, bones: points.bones[index] ?? [] })).filter(({ bones }) => bones.every(([bone]) => !bone.endsWith("Arm")));
  const bonesNear = (at: Vector3): Weights => {
    const near = chest.filter(({ place }) => Math.abs(place.y - at.y) < NEAR && place.z * at.z > 0).map(({ place, bones }) => ({ bones, away: place.distanceTo(at) }))
      .toSorted((one, other) => one.away - other.away).slice(0, NEIGHBORS);
    const whole = near.reduce((sum, { away }) => sum + 1 / (away + TOUCHING), 0);
    const shares = new Map<Weights[number][0], number>();
    for (const { bones, away } of near) for (const [bone, share] of bones) shares.set(bone, (shares.get(bone) ?? 0) + share / (away + TOUCHING) / whole);
    const most = [...shares].toSorted(([, one], [, other]) => other - one).slice(0, 4);
    const sum = most.reduce((total, [, share]) => total + share, 0);
    return most.map(([bone, share]) => [bone, share / sum] as const);
  };
  return (["chest", "back"] as const).flatMap((side) => letteringOn(PRINT, { onto: cloth, side, middle: PRINT_AT[side], high: PRINT_HIGH, color: print, edge: sock, bones: bonesNear })).map((part) => worn("print", part));
}

export function dressed(body: DressedBody, dyes: Dyes): readonly BufferGeometry[] {
  const { skin, socks, shorts, shirt } = body.pieces;
  const [flesh, cloth] = [pointsOf(body, skin), pointsOf(body, shirt)];
  const skinFaces = Object.values(skin.faces).flatMap((corners) => corners ?? []);
  const seen = skinFaces.filter((_, index) => [0, 1, 2].every((corner) => requirePresent(flesh.places[skinFaces[index - (index % 3) + corner] ?? 0], "corner").y < IN_HELMET));
  const bare = new Color(dyes.skin);
  return [
    worn("skin", cutOut(flesh, { faces: seen, dyeOf: () => bare })),
    ...sewn(pointsOf(body, socks), socks, { dyes, kind: "knit", own: dyes.sock }),
    ...sewn(pointsOf(body, shorts), shorts, { dyes, kind: "shorts", own: dyes.shorts, linedAt: SEEN_INSIDE.shorts }),
    ...sewn(cloth, shirt, { dyes, kind: "draped", own: dyes.shirt, linedAt: SEEN_INSIDE.shirt }),
    ...lettered(cloth, shirt, dyes),
  ];
}
