import { BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import man from "./bodies/man.json";
import { createBody } from "./body";
import { isDeepUnderShirt } from "./human";
import { poseStanding } from "./poses";

const MOMENTS = [0, 3, 9, 14];
const SEEN_GAP = 0.015;
const NEAREST_THE_SIDE = 0.25;
const UNDER_THE_SHIRT = { from: 1.24, to: 1.42 } as const;
const MANY_FACES = 250;
const COVERED_WITHIN = 0.35;
type Piece = "skin" | "shirt";
const cornersOf = (piece: Piece): readonly number[] => Object.values(man.pieces[piece].faces).flat();
const corners = cornersOf("shirt");

function rimsOf(flat: readonly number[]): readonly (readonly number[])[] {
  const seen = new Map<string, readonly [number, number]>();
  for (let at = 0; at < flat.length; at += 3) {
    for (const [one, other] of [[0, 1], [1, 2], [2, 0]] as const) {
      const ends = [flat[at + one] ?? 0, flat[at + other] ?? 0] as const;
      const name = ends.toSorted((a, b) => a - b).join();
      if (!seen.delete(name)) seen.set(name, ends);
    }
  }
  const beside = new Map<number, number[]>();
  for (const [one, other] of seen.values()) for (const [from, to] of [[one, other], [other, one]] as const) beside.set(from, [...(beside.get(from) ?? []), to]);
  const left = new Set(beside.keys());
  const rims: number[][] = [];
  for (const start of beside.keys()) {
    if (!left.delete(start)) continue;
    const rim = [start];
    for (const point of rim) for (const next of beside.get(point) ?? []) if (left.delete(next)) rim.push(next);
    rims.push(rim);
  }
  return rims.filter((rim) => rim.length > 12);
}

const restOf = (piece: Piece): readonly Vector3[] => {
  const { places, held } = man.pieces[piece];
  return held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / man.rounding)));
};

function standingAt(seconds: number, piece: Piece): readonly Vector3[] {
  const [rests, { held }] = [restOf(piece), man.pieces[piece]];
  const body = createBody();
  const { skeleton } = body.mesh;
  body.take(poseStanding({ seconds, groundUnder: { left: 0, right: 0 } }));
  body.mesh.updateMatrixWorld(true);
  return held.map((own, index) => {
    const rest = rests[index] ?? new Vector3();
    return own.reduce((sum, bone, slot) => (slot % 2 === 1 ? sum : sum.addScaledVector(rest.clone().applyMatrix4(skeleton.boneInverses[bone] ?? body.mesh.matrixWorld).applyMatrix4(skeleton.bones[bone]?.matrixWorld ?? body.mesh.matrixWorld), (own[slot + 1] ?? 0) / man.sharesOf)), new Vector3());
  });
}

const sheetOf = (at: readonly Vector3[]): Mesh => new Mesh(new BufferGeometry().setFromPoints([...at]).setIndex([...corners]), new MeshBasicMaterial({ side: DoubleSide }));

describe("the shirt of the person who stands", () => {
  it.each(MOMENTS)("shows a gap between each cuff and the side after %d s", (seconds) => {
    const at = standingAt(seconds, "shirt");
    const pointAt = (index: number): Vector3 => at[index] ?? new Vector3();
    const sheet = sheetOf(at);
    const farOut = (rim: readonly number[]): number => rim.reduce((sum, index) => sum + pointAt(index).x, 0) / rim.length;
    const rims = rimsOf(corners).toSorted((one, other) => farOut(one) - farOut(other));
    const cuffs = [rims[0] ?? [], rims.at(-1) ?? []];
    const gaps = cuffs.map((cuff) => {
      const inner = cuff.toSorted((one, other) => Math.abs(pointAt(one).x) - Math.abs(pointAt(other).x)).slice(0, Math.ceil(cuff.length * NEAREST_THE_SIDE));
      return Math.min(...inner.map((index) => {
        const from = pointAt(index).clone();
        const way = new Vector3(-Math.sign(from.x), 0, 0);
        return new Raycaster(from.addScaledVector(way, 0.0005), way, 0, 1).intersectObject(sheet)[0]?.distance ?? 1;
      }));
    });
    expect(Math.min(...gaps)).toBeGreaterThan(SEEN_GAP);
  });

  it.each(MOMENTS)("lets no skin through at the shoulders and under the arms after %d s", (seconds) => {
    const sheet = sheetOf(standingAt(seconds, "shirt"));
    const [at, flat] = [standingAt(seconds, "skin"), cornersOf("skin")];
    const rests = restOf("skin");
    const looked = Array.from({ length: flat.length / 3 }, (_, face) => face).filter((face) => ![0, 1, 2].every((corner) => isDeepUnderShirt(rests[flat[face * 3 + corner] ?? 0] ?? new Vector3())))
      .map((face) => [0, 1, 2].map((corner) => at[flat[face * 3 + corner] ?? 0] ?? new Vector3()) as [Vector3, Vector3, Vector3])
      .filter((ends) => ends.every(({ y }) => y > UNDER_THE_SHIRT.from && y < UNDER_THE_SHIRT.to));
    expect(looked.length).toBeGreaterThan(MANY_FACES);
    const bare = looked.filter(([a, b, c]) => {
      const out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      return new Raycaster(a.clone().add(b).add(c).divideScalar(3), out, 0, COVERED_WITHIN).intersectObject(sheet).length === 0;
    });
    expect(bare.map(([a]) => a.toArray().map((value) => value.toFixed(2)).join(" "))).toEqual([]);
  });
});
