import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import man from "./bodies/man.json";
import walkClip from "./clips/walk.json";
import { createBody } from "./body";
import { createRecordedWalk } from "./recordedWalk";

const LEVEL = { left: 0, right: 0 };
const SPEED = walkClip.meters / walkClip.seconds;
const LOWER_THIGH = { from: 0.52, to: 0.72 } as const;
const CELL = 0.015;
const LEAST_GAP = 0.004;
const WITHIN_MS = 60_000;

describe("the legs in walking", () => {
  it("pass each other without going through each other", () => {
    const body = createBody();
    const { skeleton } = body.mesh;
    const { places, held } = man.pieces.skin;
    const thighs = held.flatMap((own, index) => {
      const at = new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / man.rounding));
      return at.y > LOWER_THIGH.from && at.y < LOWER_THIGH.to && Math.abs(at.x) < 0.25 && /Thigh|Shin/.test(skeleton.bones[own[0] ?? 0]?.name ?? "") ? [{ at, own }] : [];
    });
    const walk = createRecordedWalk();
    const gaps = walkClip.frames.map((_, frame) => {
      body.take(walk({ moved: walkClip.meters / walkClip.frames.length, speed: SPEED, groundUnder: LEVEL }));
      body.mesh.updateMatrixWorld(true);
      const moves = skeleton.bones.map((bone, index) => bone.matrixWorld.clone().multiply(skeleton.boneInverses[index] ?? bone.matrixWorld));
      const inner = { left: new Map<string, number>(), right: new Map<string, number>() };
      for (const { at, own } of thighs) {
        const now = own.reduce((sum, bone, slot) => (slot % 2 === 1 ? sum : sum.addScaledVector(at.clone().applyMatrix4(moves[bone] ?? body.mesh.matrixWorld), (own[slot + 1] ?? 0) / man.sharesOf)), new Vector3());
        const cell = `${Math.round(now.y / CELL)},${Math.round(now.z / CELL)}`;
        if (at.x < 0) inner.left.set(cell, Math.max(inner.left.get(cell) ?? -Infinity, now.x));
        else inner.right.set(cell, Math.min(inner.right.get(cell) ?? Infinity, now.x));
      }
      return { frame, gap: Math.min(...[...inner.left].map(([cell, x]) => (inner.right.get(cell) ?? Infinity) - x)) };
    });
    expect(gaps.filter(({ gap }) => gap < LEAST_GAP).map(({ frame, gap }) => `${frame}: ${(gap * 1000).toFixed(1)} mm`)).toEqual([]);
  }, WITHIN_MS);
});
