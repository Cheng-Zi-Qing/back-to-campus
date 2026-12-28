import { Texture } from "three";
import type { WebGLProgramParametersWithUniforms } from "three";
import { describe, expect, it } from "vitest";
import { showBrickFaces } from "./brickFaces";
import { BrickWork } from "./brickWork";

const LOOK = { tones: [{ color: 0x9a5040, share: 1 }], mortar: 0xb0a698 };
const uniformsOf = (material: BrickWork): WebGLProgramParametersWithUniforms["uniforms"] => {
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader);
  return shader.uniforms;
};

describe("the faces of real bricks", () => {
  it("reach brick that was made before the pictures were asked for", () => {
    const uniforms = uniformsOf(new BrickWork(LOOK));
    const surface = { color: new Texture(), normal: new Texture() };
    showBrickFaces(surface);
    expect([uniforms["brickFaceColor"]?.value, uniforms["brickFaceRelief"]?.value]).toEqual([surface.color, surface.normal]);
  });

  it("bring their odd bricks along unless a building has its own", () => {
    expect(uniformsOf(new BrickWork(LOOK))["brickOddFaces"]?.value).toBe(1);
    expect(uniformsOf(new BrickWork({ ...LOOK, oddFaces: 0.2 }))["brickOddFaces"]?.value).toBe(0.2);
  });
});
