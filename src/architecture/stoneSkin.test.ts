import { MeshStandardMaterial, ShaderLib, Texture } from "three";
import type { Vector4, WebGLProgramParametersWithUniforms, WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { withStoneSkin } from "./stoneSkin";
import type { StoneKind } from "./stoneSkin";

const concrete = new MeshStandardMaterial({ color: 0xd2c2a5, map: new Texture(), roughness: 0.92 });

const compiled = (kind: StoneKind): WebGLProgramParametersWithUniforms => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader } as WebGLProgramParametersWithUniforms;
  withStoneSkin(concrete, kind).onBeforeCompile(shader, {} as WebGLRenderer);
  return shader;
};

describe("the skin of stone and concrete", () => {
  it("leaves the material of the building as it was", () => {
    const before = concrete.onBeforeCompile;
    expect(withStoneSkin(concrete, "poured")).not.toBe(concrete);
    expect(concrete.onBeforeCompile).toBe(before);
  });

  it("keeps color, picture and roughness", () => {
    const { color, map, roughness } = withStoneSkin(concrete, "poured");
    expect([color.getHex(), map, roughness]).toEqual([0xd2c2a5, concrete.map, 0.92]);
  });

  it("stains poured concrete more than dressed stone", () => {
    const [poured, dressed] = (["poured", "dressed"] as const).map((kind) => (compiled(kind).uniforms["skinStains"]?.value as Vector4).toArray());
    expect(poured?.every((stain, index) => stain > (dressed?.[index] ?? 1))).toBe(true);
  });

  it("finds its places in the shader of three", () => {
    const shader = compiled("poured");
    expect(shader.vertexShader).toContain("vSkinSpot = ");
    expect(shader.fragmentShader).toContain("vec3 skin = ");
  });
});
