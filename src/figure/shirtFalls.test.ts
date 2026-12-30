import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { BOARD } from "../motion/limits";
import man from "./bodies/man.json";
import { createBody } from "./body";
import { CROUCHES, LEANS } from "./clothMarks";
import { poseRiding } from "./poses";
import { CLOTH_FROM, clothIn, createSwungCloth } from "./swungCloth";

const HEM_WITHIN = 0.03;
const HIGHER = 0.09;
const LIES_ON_THE_SEAT = 0.035;
const AWAY_FROM_DOWN = 40;
const STICKS_OUT_AT_MOST = 0.1;
const DOWN = new Vector3(0, -1, 0);
type Name = "shorts" | "shirt";

type Piece = Readonly<{ name: Name; held: readonly (readonly number[])[]; rest: readonly Vector3[] }>;
const pieceOf = (name: Name): Piece => {
  const { held, places } = man.pieces[name];
  return { name, held, rest: held.map((_, index) => new Vector3(...[0, 1, 2].map((axis) => (places[index * 3 + axis] ?? 0) / man.rounding))) };
};

describe("the shirt of the person who rides", () => {
  const body = createBody();
  const cloth = createSwungCloth(man);
  const away = cloth.texture.image.data as unknown as Float32Array;
  const [shorts, shirt] = [pieceOf("shorts"), pieceOf("shirt")];
  const nearestTo = (place: Vector3): number => shirt.rest.reduce((best, one, index) => (one.distanceTo(place) < (shirt.rest[best]?.distanceTo(place) ?? Infinity) ? index : best), 0);
  const lowest = Math.min(...shirt.rest.map(({ y }) => y));
  const tail = shirt.rest.flatMap(({ y, z }, index) => (y < lowest + HEM_WITHIN && z > 0.06 ? [{ hem: index, above: nearestTo(new Vector3(shirt.rest[index]?.x ?? 0, y + HIGHER, z)) }] : []));
  const placeOf = ({ name, held, rest }: Piece, index: number): Vector3 => {
    const { bones, boneInverses } = body.mesh.skeleton;
    const from = (rest[index] ?? new Vector3()).clone().add(new Vector3().fromArray(away, (CLOTH_FROM[name] + index) * 4));
    const own = held[index] ?? [];
    return own.reduce((sum, bone, slot) => (slot % 2 === 1 ? sum : sum.addScaledVector(from.clone().applyMatrix4(boneInverses[bone] ?? body.mesh.matrixWorld).applyMatrix4(bones[bone]?.matrixWorld ?? body.mesh.matrixWorld), (own[slot + 1] ?? 0) / man.sharesOf)), new Vector3());
  };

  it.each(CROUCHES.flatMap((crouch) => LEANS.map((lean) => ({ crouch, lean }))))("hangs down behind and does not stand out like a tail, crouched $crouch m and leaning $lean", ({ crouch, lean }) => {
    body.take(poseRiding({ kick: 0, speed: 6, sideways: 1, crouch, lean, seconds: 0 }, BOARD.kickShare));
    body.mesh.updateMatrixWorld(true);
    cloth.swing(clothIn({ share: 1, roll: { lean, crouch } }));
    const seat = shorts.rest.map((_, index) => placeOf(shorts, index));
    const sticksOut = tail.filter(({ hem, above }) => {
      const at = placeOf(shirt, hem);
      const isFree = Math.min(...seat.map((place) => place.distanceTo(at))) > LIES_ON_THE_SEAT;
      return isFree && (at.clone().sub(placeOf(shirt, above)).angleTo(DOWN) * 180) / Math.PI > AWAY_FROM_DOWN;
    });
    expect(tail.length).toBeGreaterThan(20);
    expect(sticksOut.length / tail.length).toBeLessThan(STICKS_OUT_AT_MOST);
  });
});
