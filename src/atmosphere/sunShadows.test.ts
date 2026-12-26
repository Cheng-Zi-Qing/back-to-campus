import { DirectionalLight, Scene, ShaderChunk, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createSunShadows, RESTING_PICTURES, SETTLING_PICTURES, withBlock } from "./sunShadows";

const UP = new Vector3(0, 1, 0);
const layersOf = (scene: Scene) => scene.children.filter((child): child is DirectionalLight => child instanceof DirectionalLight);

function campus() {
  const scene = new Scene();
  const shadows = createSunShadows(scene);
  const [near, far] = layersOf(scene);
  if (near === undefined || far === undefined) throw new Error("two layers expected");
  const isFarDrawnAt = (x: number): boolean => {
    far.shadow.needsUpdate = false;
    shadows.follow(new Vector3(x, 0, 0), UP);
    return far.shadow.needsUpdate;
  };
  return { shadows, near, far, isFarDrawnAt };
}

describe("shadows of the sun", () => {
  it("reach far beyond the sharp ones and give no second sunlight", () => {
    const { shadows, near, far } = campus();
    expect(shadows.sun).toBe(near);
    expect(far.shadow.camera.right).toBeGreaterThan(near.shadow.camera.right * 5);
    expect(far.intensity).toBe(0);
  });

  it("are sharp around the viewer at every step, and drawn again far off only after a walk", () => {
    const { near, isFarDrawnAt } = campus();
    expect(isFarDrawnAt(0)).toBe(true);
    expect(isFarDrawnAt(50)).toBe(false);
    expect(near.target.position.x).toBe(50);
    expect(isFarDrawnAt(260)).toBe(true);
    expect(isFarDrawnAt(300)).toBe(false);
  });

  it("are drawn again far off when the sun or the campus changed", () => {
    const { shadows, isFarDrawnAt } = campus();
    isFarDrawnAt(0);
    shadows.drawAgain();
    expect(isFarDrawnAt(0)).toBe(true);
  });

  it("are used by every material and by the water, once", () => {
    campus();
    campus();
    expect(ShaderChunk.shadowmap_pars_fragment.split("float sunShadow()")).toHaveLength(2);
    expect(ShaderChunk.lights_fragment_begin).toContain("sunShadow()");
    expect(ShaderChunk.lights_fragment_begin).not.toContain("NUM_DIR_LIGHTS; i ++");
    expect(ShaderChunk.shadowmask_pars_fragment).not.toContain("NUM_DIR_LIGHT_SHADOWS; i ++");
  });
});

describe("sharp shadows around the viewer", () => {
  const HERE = new Vector3(0, 0, 0);
  function standing() {
    const { shadows, near } = campus();
    const isDrawnAt = (viewer: Vector3, eye = viewer): boolean => {
      near.shadow.needsUpdate = false;
      shadows.follow(viewer, UP, eye);
      return near.shadow.needsUpdate;
    };
    const drawnIn = (pictures: number): number => Array.from({ length: pictures }, () => isDrawnAt(HERE)).filter(Boolean).length;
    return { shadows, near, isDrawnAt, drawnIn };
  }

  it("are drawn in every picture until all around has settled, then rest", () => {
    const { near, drawnIn } = standing();
    expect(near.shadow.autoUpdate).toBe(false);
    expect(drawnIn(SETTLING_PICTURES)).toBe(SETTLING_PICTURES);
    expect(drawnIn(RESTING_PICTURES - 1)).toBe(0);
  });

  it("are looked after once in a while even at rest, so that nothing forgotten stays wrong", () => {
    const { drawnIn } = standing();
    drawnIn(SETTLING_PICTURES);
    expect(drawnIn(RESTING_PICTURES * 3)).toBe(3);
  });

  it("are drawn at once when the viewer or only the camera moves, and settle anew", () => {
    const { isDrawnAt, drawnIn } = standing();
    drawnIn(SETTLING_PICTURES + 5);
    expect(isDrawnAt(new Vector3(0.01, 0, 0))).toBe(true);
    drawnIn(SETTLING_PICTURES + 5);
    expect(isDrawnAt(HERE, new Vector3(0, 0.5, 0))).toBe(true);
    expect(drawnIn(SETTLING_PICTURES)).toBe(SETTLING_PICTURES);
  });

  it("rest although a standing body trembles, but notice the slowest walk", () => {
    const { isDrawnAt } = standing();
    const drawnAlong = (metersAPicture: number): number => Array.from({ length: SETTLING_PICTURES * 3 }, (_, picture) => isDrawnAt(new Vector3(picture * metersAPicture, 0.0001 * (picture % 2), 0))).filter(Boolean).length;
    expect(drawnAlong(0.000002)).toBeLessThan(SETTLING_PICTURES + 5);
    expect(drawnAlong(0.001)).toBeGreaterThan(SETTLING_PICTURES * 3 - 10);
  });

  it("are drawn at once when the sun or the campus changed", () => {
    const { shadows, near, drawnIn } = standing();
    drawnIn(SETTLING_PICTURES + 5);
    near.shadow.needsUpdate = false;
    shadows.drawAgain();
    expect(near.shadow.needsUpdate).toBe(true);
    expect(drawnIn(SETTLING_PICTURES - 1)).toBe(SETTLING_PICTURES - 1);
  });
});

describe("shadows while something is measured", () => {
  it("are drawn always around the viewer, stay where they are far off, and settle anew afterwards", () => {
    const { shadows, near, isFarDrawnAt } = campus();
    isFarDrawnAt(0);
    shadows.drawAlways(true);
    expect(near.shadow.autoUpdate).toBe(true);
    shadows.drawAlways(false);
    expect(near.shadow.autoUpdate).toBe(false);
    expect(near.shadow.needsUpdate).toBe(true);
    expect(isFarDrawnAt(0)).toBe(false);
  });
});

describe("a block of a shader", () => {
  it("is replaced to its own end, with the blocks inside it", () => {
    expect(withBlock("a\n#if X\nb\n#if Y\n#endif\n#endif\nc", "#if X", "new")).toBe("a\nnew\nc");
  });

  it("is missed loudly", () => {
    expect(() => withBlock("a", "#if X", "new")).toThrow();
  });
});
