import { Plane, Vector3, Vector4 } from "three";
import type { Camera, Mesh } from "three";

type Mirror = Pick<Mesh, "onBeforeRender">;

const UPWARD = new Vector3(0, 1, 0);

export function clipAtWater(camera: Camera & Readonly<{ far?: number }>, waterLevel: number): void {
  const surface = new Plane().setFromNormalAndCoplanarPoint(UPWARD, new Vector3(0, waterLevel, 0)).applyMatrix4(camera.matrixWorldInverse);
  const above = new Vector4(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
  const { elements } = camera.projectionMatrix;
  const [wide = 1, , , , , high = 1, , , aside = 0, aloft = 0] = elements;
  const farthestCorner = new Vector4((Math.sign(above.x) + aside) / wide, (Math.sign(above.y) + aloft) / high, -1, 1 / (camera.far ?? Number.POSITIVE_INFINITY));
  above.divideScalar(above.dot(farthestCorner));
  [elements[2], elements[6], elements[10], elements[14]] = [-above.x, -above.y, -1 - above.z, -above.w];
}

export function clipMirrorAtWater(water: Mirror, waterLevel: number): void {
  const drawMirror = water.onBeforeRender;
  water.onBeforeRender = (...picture) => {
    const [renderer, scene] = picture;
    if (!renderer.capabilities.reversedDepthBuffer) return drawMirror.apply(water, picture);
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (...drawing) => {
      before.apply(scene, drawing);
      clipAtWater(Object.assign(drawing[2], { _reversedDepth: true }), waterLevel);
    };
    try {
      drawMirror.apply(water, picture);
    } finally {
      scene.onBeforeRender = before;
    }
  };
}
