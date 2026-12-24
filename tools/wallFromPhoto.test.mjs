import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cameraFault, pointOnWall, rayAt, standFromColumn, standOf } from "./wallFromPhoto.mjs";

const SIZE = [1512, 781];

function pixelOf(view, eye, spot) {
  const middle = [SIZE[0] / 2, SIZE[1] / 2];
  const axes = { ahead: rayAt(view, middle), right: difference(rayAt(view, [middle[0] + 1, middle[1]]), rayAt(view, middle)), up: difference(rayAt(view, [middle[0], middle[1] - 1]), rayAt(view, middle)) };
  const away = difference(spot, eye);
  const depth = dot(away, axes.ahead) / dot(axes.ahead, axes.ahead);
  return [middle[0] + dot(away, axes.right) / depth, middle[1] - dot(away, axes.up) / depth];
}
const difference = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

describe("a wall measured from a photo", () => {
  it("looks north at heading zero and east at ninety", () => {
    const middle = [SIZE[0] / 2, SIZE[1] / 2];
    expect(rayAt({ heading: 0, pitch: 0, fov: 60, size: SIZE }, middle).z).toBeLessThan(0);
    expect(rayAt({ heading: 90, pitch: 0, fov: 60, size: SIZE }, middle).x).toBeGreaterThan(0);
  });

  it("finds the camera and any point on the wall again", async () => {
    const measure = (min, max) => fc.double({ min, max, noNaN: true });
    await fc.assert(fc.property(measure(-25, 25), measure(0, 12), measure(12, 40), measure(2, 28), measure(0, 14), (aside, pitch, distance, along, height) => {
      const view = { heading: 180 + aside, pitch, fov: 75, size: SIZE };
      const ends = [{ x: 30, z: 0 }, { x: 0, z: 0 }];
      const eye = { x: 15, y: 2.5, z: -distance };
      const seen = (place, y) => pixelOf(view, eye, { x: 30 - place, y, z: 0 });
      const stand = standOf(view, { ends, pixels: [seen(0, 3), seen(30, 3)], known: { pixel: seen(10, 9), height: 9 } });
      expect(stand.x).toBeCloseTo(eye.x, 4);
      expect(stand.y).toBeCloseTo(eye.y, 4);
      const found = pointOnWall(view, { ends, eye: stand }, seen(along, height));
      expect(found.along).toBeCloseTo(along, 4);
      expect(found.height).toBeCloseTo(height, 4);
    }));
  });

  it("finds the camera from one column of the wall with two known heights", () => {
    const view = { heading: 171, pitch: 8, fov: 75, size: SIZE };
    const eye = { x: 18, y: 2.6, z: -22 };
    const seen = (y) => pixelOf(view, eye, { x: 24, y, z: 0 });
    const stand = standFromColumn(view, { ends: [{ x: 30, z: 0 }, { x: 0, z: 0 }], along: 6, top: { pixel: seen(11), height: 11 }, bottom: { pixel: seen(0), height: 0 } });
    expect([stand.x, stand.y, stand.z].map((value, index) => value - [eye.x, eye.y, eye.z][index])).toEqual([expect.closeTo(0, 4), expect.closeTo(0, 4), expect.closeTo(0, 4)]);
  });

  it("doubts a camera that does not stand as high above the road as the car does", () => {
    expect(cameraFault({ y: -0.9 }, -3.4)).toBeUndefined();
    expect(cameraFault({ y: -2.1 }, -3.4)).toContain("1.3 m above the road");
    expect(cameraFault({ y: 1.5 }, -3.4)).toContain("4.9 m above the road");
  });

  it("refuses wall ends given in the wrong order", () => {
    const view = { heading: 180, pitch: 0, fov: 75, size: SIZE };
    expect(() => standOf(view, { ends: [{ x: 0, z: 0 }, { x: 30, z: 0 }], pixels: [[200, 400], [1300, 400]], known: { pixel: [700, 500], height: 0 } })).toThrow("left");
  });
});
