import { BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createBody } from "./body";
import { poseRiding, poseStanding, poseWalking } from "./poses";
import type { Pose } from "./skeleton";

const COVERED_FROM = 0.925;
const SHIRT = 0xff0000;
const SHORTS = 0x00ff00;
const SHIRT_BELOW = 1.2;
const BESIDE = 0.24;
const REACH = 0.3;
const MOST_SHOWING = 0.01;
const LOOKED_AT_WITHIN_MS = 30_000;
const LEVEL = { left: 0, right: 0 };
const poses: Readonly<Record<string, Pose>> = {
  standing: poseStanding({ seconds: 3, groundUnder: LEVEL }),
  ...Object.fromEntries([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((phase) => [`walking at ${phase}`, poseWalking({ phase, speed: 1.9, groundUnder: LEVEL })])),
  ...Object.fromEntries([0.05, 0.2, 0.4, 0.6, 0.8].map((kick) => [`kicking at ${kick}`, poseRiding({ kick, speed: 4, sideways: 0, crouch: 0, lean: 0, seconds: 0 }, 0.46)])),
  ...Object.fromEntries([-0.4, 0, 0.4].map((lean) => [`rolling, leaning ${lean}`, poseRiding({ kick: 0, speed: 6, sideways: 1, crouch: 0, lean, seconds: 0 }, 0.46)])),
};

const body = createBody({ cap: 0, shades: 0, hair: 0, lips: 0, stripe: 0, shirt: SHIRT, print: 0, shorts: SHORTS, side: SHORTS, rib: 0, sock: 0, shoe: 0, sole: 0, skin: 0 });
const { geometry } = body.mesh;
const [place, normal, color] = [geometry.getAttribute("position"), geometry.getAttribute("normal"), geometry.getAttribute("color")];
const every = Array.from({ length: place.count }, (_, index) => index);
const isShirt = every.map((index) => color.getX(index) > 0.05 && place.getY(index) < SHIRT_BELOW && Math.abs(place.getX(index)) < BESIDE);
const faces = Array.from(geometry.getIndex()?.array ?? []);
const shirtFaces = Array.from({ length: faces.length / 3 }, (_, face) => faces.slice(face * 3, face * 3 + 3)).filter((corners) => corners.every((corner) => isShirt[corner])).flat();
const facesOut = (index: number): boolean => Math.abs(normal.getY(index)) < 0.4 && normal.getX(index) * place.getX(index) >= 0 && normal.getX(index) * place.getX(index) + normal.getZ(index) * place.getZ(index) > 0.03;
const shorts = every.filter((index) => facesOut(index) && color.getY(index) > 0.05 && place.getY(index) > COVERED_FROM);

function showing(pose: Pose): number {
  body.take(pose);
  body.mesh.updateMatrixWorld(true);
  body.mesh.skeleton.update();
  const posed = (index: number, away = 0): Vector3 => body.mesh.applyBoneTransform(index, new Vector3().fromBufferAttribute(place, index).addScaledVector(new Vector3().fromBufferAttribute(normal, index), away));
  const cloth = new Mesh(new BufferGeometry().setFromPoints(every.map((index) => (isShirt[index] ? posed(index) : new Vector3()))).setIndex(shirtFaces), new MeshBasicMaterial({ side: DoubleSide }));
  const isBare = (index: number): boolean => {
    const from = posed(index);
    return new Raycaster(from, posed(index, REACH).sub(from).normalize(), 0, REACH).intersectObject(cloth).length === 0;
  };
  return shorts.filter(isBare).length / shorts.length;
}

describe("the clothes of the figure", () => {
  it("keep the shorts under the shirt in every pose", () => {
    expect(shirtFaces.length).toBeGreaterThan(5000);
    expect(shorts.length).toBeGreaterThan(60);
    const bare = Object.entries(poses).map(([name, pose]) => [name, showing(pose)] as const).filter(([, share]) => share > MOST_SHOWING);
    expect(bare).toEqual([]);
  }, LOOKED_AT_WITHIN_MS);
});
