import { DirectionalLight, Scene, ShaderChunk, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createSunShadows, withBlock } from "./sunShadows";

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
    shadows.drawFarAgain();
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

describe("a block of a shader", () => {
  it("is replaced to its own end, with the blocks inside it", () => {
    expect(withBlock("a\n#if X\nb\n#if Y\n#endif\n#endif\nc", "#if X", "new")).toBe("a\nnew\nc");
  });

  it("is missed loudly", () => {
    expect(() => withBlock("a", "#if X", "new")).toThrow();
  });
});
