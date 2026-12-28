import { Color, ShaderLib } from "three";
import type { WebGLProgramParametersWithUniforms } from "three";
import { describe, expect, it } from "vitest";
import { BrickWork, evenColorOf, MOST_TONES, tonesOf } from "./brickWork";

const RED = { color: 0x9a5040, share: 3 };
const DARK = { color: 0x4a3030, share: 1 };
const LOOK = { tones: [RED, DARK], mortar: 0xb0a698 };
const compiled = (material: BrickWork): WebGLProgramParametersWithUniforms => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader);
  return shader;
};

describe("brick laid by numbers", () => {
  it("gives every tone its share of the bricks", () => {
    expect(tonesOf(LOOK.tones).steps.slice(0, 2).map(({ w }) => w)).toEqual([0, 0.75]);
  });

  it("never picks a tone that was not given", () => {
    expect(tonesOf([RED]).steps.slice(1).every(({ w }) => w > 1)).toBe(true);
  });

  it("looks from afar like the mean of its bricks", () => {
    const [red, dark] = [new Color(RED.color), new Color(DARK.color)];
    expect(tonesOf(LOOK.tones).mean.r).toBeCloseTo((red.r * 3 + dark.r) / 4);
  });

  it("refuses no tones and too many", () => {
    expect(() => tonesOf([])).toThrow("brickWork.tones");
    expect(() => tonesOf(Array.from({ length: MOST_TONES + 1 }, () => RED))).toThrow("brickWork.tones");
  });

  it("finds its places in the shader of three", () => {
    const { fragmentShader } = compiled(new BrickWork(LOOK));
    for (const placed of ["uniform vec4 brickTones", "vec3 brickLaid", "float recessed"]) expect(fragmentShader).toContain(placed);
  });

  it("stays brick when a building tints its own copy", () => {
    const tinted = new BrickWork(LOOK).clone();
    tinted.color.setRGB(0.5, 0.5, 0.5);
    expect(tinted).toBeInstanceOf(BrickWork);
    expect(tinted.defines).toHaveProperty("USE_UV");
    expect(compiled(tinted).uniforms["brickMean"]?.value).toEqual(tonesOf(LOOK.tones).mean);
  });

  it("lays courses of headers only in the English bond", () => {
    expect(compiled(new BrickWork(LOOK)).uniforms["brickHeaders"]?.value).toBe(0);
    expect(compiled(new BrickWork({ ...LOOK, bond: "english" })).uniforms["brickHeaders"]?.value).toBe(1);
  });

  it("shows more mortar from afar where every second course is of headers", () => {
    expect(evenColorOf({ ...LOOK, bond: "english" }).b).toBeGreaterThan(evenColorOf(LOOK).b);
  });
});
