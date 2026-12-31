import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import man from "./bodies/man.json";
import walkClip from "./clips/walk.json";
import { createBody } from "./body";
import { createRecordedWalk } from "./recordedWalk";
import { CLOTH_FROM, clothIn, createSwungCloth } from "./swungCloth";

const LEVEL = { left: 0, right: 0 };
const SPEED = walkClip.meters / walkClip.seconds;
const CELL = 0.005;
const VIEW = { left: -0.4, low: 0.55, wide: 160, high: 120 } as const;
const ABOVE_THE_HEMS = 0.7;
const BESIDE_THE_SEAT = 0.1;
const OPENING_AT_MOST = 0.0032;
const EVERY = 3;
const TURNS = [0, 0.25, -0.25] as const;
const PIECES = ["skin", "shorts", "shirt"] as const;
const WITHIN_MS = 60_000;

const body = createBody();
const cloth = createSwungCloth(man);
const away = cloth.texture.image.data as unknown as Float32Array;
const parts = PIECES.map((name) => {
  const { places, held, faces } = man.pieces[name];
  return { name, held, flat: Object.values(faces).flat(), rest: held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / man.rounding))) };
});

function placesNow(): readonly Readonly<{ flat: readonly number[]; at: readonly Vector3[] }>[] {
  const { skeleton } = body.mesh;
  const moves = skeleton.bones.map((bone, index) => bone.matrixWorld.clone().multiply(skeleton.boneInverses[index] ?? bone.matrixWorld));
  return parts.map(({ name, held, flat, rest }) => ({ flat, at: rest.map((place, index) => {
    const from = name === "skin" ? place : place.clone().add(new Vector3().fromArray(away, (CLOTH_FROM[name] + index) * 4));
    const own = held[index] ?? [];
    return own.reduce((sum, bone, slot) => (slot % 2 === 1 ? sum : sum.addScaledVector(from.clone().applyMatrix4(moves[bone] ?? body.mesh.matrixWorld), (own[slot + 1] ?? 0) / man.sharesOf)), new Vector3());
  }) }));
}

function holeSeen(turn: number, pieces: ReturnType<typeof placesNow>): number {
  const filled = new Uint8Array(VIEW.wide * VIEW.high);
  const seat = body.bones.hips.getWorldPosition(new Vector3());
  for (const { flat, at } of pieces) {
    const flatOf = at.map(({ x, y, z }) => [((x - seat.x) * Math.cos(turn) - (z - seat.z) * Math.sin(turn) - VIEW.left) / CELL, (y - VIEW.low) / CELL] as const);
    for (let face = 0; face < flat.length; face += 3) {
      const [[ax, ay], [bx, by], [cx, cy]] = [0, 1, 2].map((corner) => flatOf[flat[face + corner] ?? 0] ?? [0, 0]) as [readonly [number, number], readonly [number, number], readonly [number, number]];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area === 0) continue;
      for (let row = Math.max(0, Math.floor(Math.min(ay, by, cy))); row <= Math.min(VIEW.high - 1, Math.max(ay, by, cy)); row++) {
        for (let column = Math.max(0, Math.floor(Math.min(ax, bx, cx))); column <= Math.min(VIEW.wide - 1, Math.max(ax, bx, cx)); column++) {
          const one = ((bx - ax) * (row - ay) - (column - ax) * (by - ay)) / area;
          const other = ((column - ax) * (cy - ay) - (cx - ax) * (row - ay)) / area;
          if (one >= 0 && other >= 0 && one + other <= 1) filled[row * VIEW.wide + column] = 1;
        }
      }
    }
  }
  const waiting = Array.from({ length: VIEW.high }, (_, row) => [row * VIEW.wide, row * VIEW.wide + VIEW.wide - 1]).flat().concat(Array.from({ length: VIEW.wide }, (_, column) => column)).filter((cell) => filled[cell] === 0);
  for (const cell of waiting) filled[cell] = 2;
  for (const cell of waiting) for (const next of [cell - 1, cell + 1, cell - VIEW.wide, cell + VIEW.wide]) if (filled[next] === 0) { filled[next] = 2; waiting.push(next); }
  return filled.reduce((sum, value, cell) => (value === 0 && Math.abs((cell % VIEW.wide) * CELL + VIEW.left) < BESIDE_THE_SEAT && Math.floor(cell / VIEW.wide) * CELL + VIEW.low > ABOVE_THE_HEMS ? sum + CELL ** 2 : sum), 0);
}

describe("the shorts in walking", () => {
  it("show a slit between the legs and no wide opening", () => {
    const walk = createRecordedWalk();
    const holes = walkClip.frames.flatMap((_, frame) => {
      const pose = walk({ moved: walkClip.meters / walkClip.frames.length, speed: SPEED, groundUnder: LEVEL });
      if (frame % EVERY !== 0) return [];
      body.take(pose);
      body.mesh.updateMatrixWorld(true);
      cloth.swing(clothIn({ share: 1, walk: { along: walk.along() } }));
      const now = placesNow();
      return [{ frame, hole: Math.max(...TURNS.map((turn) => holeSeen(turn, now))) }];
    });
    expect(holes.filter(({ hole }) => hole > OPENING_AT_MOST).map(({ frame, hole }) => `${frame}: ${(hole * 10_000).toFixed(1)} cm2`)).toEqual([]);
  }, WITHIN_MS);
});
