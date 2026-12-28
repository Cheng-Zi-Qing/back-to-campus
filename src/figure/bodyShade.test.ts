import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Limb } from "../atmosphere/figureShade";
import { createBody } from "./body";
import type { Clothes } from "./body";
import { limbsOf } from "./bodyShade";
import { poseRiding, poseStanding, poseWalking } from "./poses";
import type { Pose } from "./skeleton";
import { BOARD } from "../motion/limits";

const PARTS = ["cap", "shades", "hair", "lips", "stripe", "shirt", "print", "shorts", "side", "rib", "sock", "shoe", "sole", "skin"] as const satisfies readonly (keyof Clothes)[];
const body = createBody(Object.fromEntries(PARTS.map((part) => [part, new Color(1, 1, 1).getHex()])) as Clothes);
const CELL = 0.015;
const SPAN = 180;
const LEVEL = { left: 0, right: 0 };
const POSES: Readonly<Record<string, Pose>> = {
  standing: poseStanding({ seconds: 0, groundUnder: LEVEL, crouch: 0 }),
  walking: poseWalking({ phase: 0.1, speed: 1.6, groundUnder: LEVEL, crouch: 0 }),
  skating: poseRiding({ kick: 0, speed: 6, sideways: 1, crouch: 0, lean: 0, across: 0, pushesOn: 0, seconds: 0 }, BOARD.kickShare),
};
const SUNS = [["behind", 0, 0.75], ["beside", Math.PI / 2, 0.75], ["low and aslant", 0.8, 0.35]] as const;

type Flat = readonly [across: number, up: number];
type Mask = Uint8Array;

function sunView(turn: number, height: number): (place: Vector3) => Flat {
  const toward = new Vector3(Math.sin(turn) * Math.cos(height), Math.sin(height), Math.cos(turn) * Math.cos(height));
  const across = new Vector3(0, 1, 0).cross(toward).normalize();
  const up = toward.clone().cross(across);
  return (place) => [place.dot(across) / CELL + SPAN / 2, (place.dot(up) - 0.6) / CELL + SPAN / 2];
}

function fill(mask: Mask, spots: readonly Flat[], isIn: (x: number, y: number) => boolean, margin = 0): void {
  const range = (axis: 0 | 1): readonly [number, number] => [Math.max(0, Math.floor(Math.min(...spots.map((spot) => spot[axis])) - margin)), Math.min(SPAN - 1, Math.ceil(Math.max(...spots.map((spot) => spot[axis])) + margin))];
  const [[left, right], [low, high]] = [range(0), range(1)];
  for (let y = low; y <= high; y++) for (let x = left; x <= right; x++) if (isIn(x, y)) mask[y * SPAN + x] = 1;
}

function maskOfBody(see: (place: Vector3) => Flat): Mask {
  const mask = new Uint8Array(SPAN * SPAN);
  body.mesh.updateMatrixWorld(true);
  body.mesh.skeleton.update();
  body.mesh.traverse((part) => {
    if (!("geometry" in part)) return;
    const mesh = part as typeof body.mesh;
    const [places, index] = [mesh.geometry.getAttribute("position"), mesh.geometry.getIndex()];
    const spots = Array.from({ length: places.count }, (_, at) => {
      const place = new Vector3().fromBufferAttribute(places, at);
      if (mesh === body.mesh) mesh.applyBoneTransform(at, place);
      return see(place.applyMatrix4(mesh.matrixWorld));
    });
    for (let corner = 0; corner < (index?.count ?? places.count); corner += 3) {
      const [a, b, c] = [0, 1, 2].map((turn) => spots[index?.getX(corner + turn) ?? corner + turn] ?? [0, 0]) as [Flat, Flat, Flat];
      const side = ([px, py]: Flat, [qx, qy]: Flat, x: number, y: number): number => (qx - px) * (y - py) - (qy - py) * (x - px);
      fill(mask, [a, b, c], (x, y) => {
        const sides = [side(a, b, x, y), side(b, c, x, y), side(c, a, x, y)];
        return sides.every((one) => one >= 0) || sides.every((one) => one <= 0);
      });
    }
  });
  return mask;
}

function maskOfLimbs(limbs: readonly Limb[], see: (place: Vector3) => Flat): Mask {
  const mask = new Uint8Array(SPAN * SPAN);
  for (const { from, to, radius } of limbs) {
    const [[ax, ay], [bx, by]] = [see(from), see(to)];
    const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    fill(mask, [[ax, ay], [bx, by]], (x, y) => {
      const along = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long));
      return Math.hypot(x - ax - (bx - ax) * along, y - ay - (by - ay) * along) <= radius / CELL;
    }, radius / CELL);
  }
  return mask;
}

const cellsWhere = (isWanted: (cell: number) => boolean): number => Array.from({ length: SPAN * SPAN }, (_, cell) => cell).filter(isWanted).length;

describe("the shadow of the person", () => {
  const cases = Object.entries(POSES).flatMap(([name, pose]) => SUNS.map(([sun, turn, height]) => ({ name, pose, sun, turn, height })));

  it.each(cases)("has the outline of the dressed body, $name with the sun $sun", ({ pose, turn, height }) => {
    const [MOST_MISSING, MOST_ADDED] = [0.1, 0.1];
    body.take(pose);
    const see = sunView(turn, height);
    const [seen, cast] = [maskOfBody(see), maskOfLimbs(limbsOf(body), see)];
    const whole = cellsWhere((cell) => seen[cell] === 1);
    expect(cellsWhere((cell) => seen[cell] === 1 && cast[cell] === 0) / whole, "missing").toBeLessThan(MOST_MISSING);
    expect(cellsWhere((cell) => seen[cell] === 0 && cast[cell] === 1) / whole, "added").toBeLessThan(MOST_ADDED);
  });
});
