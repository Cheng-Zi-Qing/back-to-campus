import { MathUtils, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createBody } from "./body";
import { poseRiding } from "./poses";
import { BINDS, SIDES, signOf } from "./skeleton";
import type { Bone } from "./skeleton";

const PALM = { up: 0.05, ahead: 0.3 } as const;
const KICK_SHARE = 0.46;
const SITS_BACK = { least: 0.01, most: 0.2 } as const;
const BACK_BENDS_AT_MOST = 8;
const OVER_THE_FEET = { heel: -0.05, toes: 0.16 } as const;
const HINGES_WITH_CROUCH = 15;
const MASS = { head: 0.08, chest: 0.32, hips: 0.3, leftShin: 0.15, rightShin: 0.15 } as const satisfies Partial<Record<Bone, number>>;
const RIDES = [0, 0.12, 0.25].flatMap((crouch) => [2, 6, 12].map((speed) => ({ crouch, speed })));

function postureOf({ crouch, speed }: (typeof RIDES)[number]) {
  const body = createBody();
  body.take(poseRiding({ kick: 0, sideways: 1, speed, crouch, lean: 0, seconds: 0 }, KICK_SHARE));
  body.mesh.updateMatrixWorld(true);
  const at = (bone: Bone): Vector3 => body.bones[bone].getWorldPosition(new Vector3());
  const ahead = new Vector3(0, 0, -1).transformDirection(body.bones.hips.matrixWorld).setY(0).normalize();
  const pitchOf = (bone: Bone): number => {
    const up = new Vector3(0, 1, 0).transformDirection(body.bones[bone].matrixWorld);
    return MathUtils.radToDeg(Math.atan2(up.dot(ahead), up.y));
  };
  const ankles = at("leftFoot").add(at("rightFoot")).multiplyScalar(0.5);
  const aheadOfAnkles = (bone: Bone): number => at(bone).sub(ankles).dot(ahead);
  return {
    back: -aheadOfAnkles("hips"), pelvis: pitchOf("hips"), bend: Math.abs(pitchOf("chest") - pitchOf("hips")),
    weight: (Object.keys(MASS) as (keyof typeof MASS)[]).reduce((sum, bone) => sum + MASS[bone] * aheadOfAnkles(bone), 0),
  };
}

describe("a person who rolls on the board", () => {
  it.each(RIDES)("sits back with a straight back over the feet, crouching $crouch at $speed m/s", (ride) => {
    const { back, bend, weight } = postureOf(ride);
    expect(back).toBeGreaterThan(SITS_BACK.least);
    expect(back).toBeLessThan(SITS_BACK.most);
    expect(bend).toBeLessThan(BACK_BENDS_AT_MOST);
    expect(weight).toBeGreaterThan(OVER_THE_FEET.heel);
    expect(weight).toBeLessThan(OVER_THE_FEET.toes);
  });

  it.each(RIDES)("turns no palm up or ahead, crouching $crouch at $speed m/s", (ride) => {
    const body = createBody();
    body.take(poseRiding({ kick: 0, sideways: 1, lean: 0, seconds: 0, ...ride }, KICK_SHARE));
    body.mesh.updateMatrixWorld(true);
    const ahead = new Vector3(0, 0, -1).transformDirection(body.bones.hips.matrixWorld).setY(0).normalize();
    for (const side of SIDES) {
      const rest = new Quaternion().fromArray((BINDS[`${side}Hand`] ?? []).slice(3) as [number, number, number, number]);
      const palm = new Vector3(-signOf(side), 0, 0).applyQuaternion(rest.invert()).applyQuaternion(body.bones[`${side}Hand`].getWorldQuaternion(new Quaternion()));
      expect(palm.y).toBeLessThan(PALM.up);
      expect(palm.dot(ahead)).toBeLessThan(PALM.ahead);
    }
  });

  it("folds at the hips to go lower", () => {
    expect(postureOf({ crouch: 0.25, speed: 6 }).pelvis - postureOf({ crouch: 0, speed: 6 }).pelvis).toBeGreaterThan(HINGES_WITH_CROUCH);
  });
});
