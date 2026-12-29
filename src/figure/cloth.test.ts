import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { bodySteps, CLOTHES } from "./body";
import { WORN } from "./cloth";
import { requirePresent } from "../invariant";
import { BINDS } from "./skeleton";
import type { Bone } from "./skeleton";

const BLACK_COTTON = 0.022;
const WHITE_COTTON = 0.76;
const brightest = (color: number): number => {
  const { r, g, b } = new Color(color);
  return Math.max(r, g, b);
};

describe("the clothes", () => {
  it.each(["cap", "shirt", "side", "rib", "shorts", "print", "stripe", "sock"] as const)("%s throws back as much light as dyed cotton can", (part) => {
    expect(brightest(CLOTHES[part])).toBeGreaterThan(BLACK_COTTON);
    expect(brightest(CLOTHES[part])).toBeLessThan(WHITE_COTTON);
  });

  it("are told apart from skin and shoes on every point of the body", () => {
    const parts = bodySteps().flatMap((make) => make());
    for (const part of parts) expect(part.getAttribute(WORN)?.count).toBe(part.getAttribute("position").count);
    const kinds = new Set(parts.map((part) => part.getAttribute(WORN).getX(0)));
    expect(kinds.size).toBeGreaterThan(2);
  });
});

describe("the arm", () => {
  const FROM_SHOULDER = { biceps: 0.19, crook: 0.262 } as const;
  it("has a biceps in front and an elbow behind, it is no pipe", () => {
    const place = requirePresent(bodySteps()[0]?.()[0], "skin").getAttribute("position");
    const jointOf = (bone: Bone): Vector3 => new Vector3(...(requirePresent(BINDS[bone], "resting joint").slice(0, 3) as [number, number, number]));
    const [shoulder, elbow] = [jointOf("rightArm"), jointOf("rightForearm")];
    const down = elbow.sub(shoulder).normalize();
    const behind = new Vector3(0, 0, 1).addScaledVector(down, -down.z).normalize();
    const spots = Array.from({ length: place.count }, (_, index) => new Vector3().fromBufferAttribute(place, index).sub(shoulder)).map((spot) => ({ along: spot.dot(down), z: spot.dot(behind), off: spot.clone().addScaledVector(down, -spot.dot(down)).length() })).filter(({ off }) => off < 0.1);
    const reach = (at: number, way: 1 | -1): number => Math.max(...spots.filter(({ along }) => Math.abs(along - at) < 0.012).map(({ z }) => z * way));
    expect(reach(FROM_SHOULDER.biceps, -1)).toBeGreaterThan(reach(FROM_SHOULDER.crook, -1) + 0.017);
    expect(reach(FROM_SHOULDER.crook, 1)).toBeGreaterThan(reach(FROM_SHOULDER.crook, -1) + 0.009);
  });
});
