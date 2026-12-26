import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { createGlass, createMetal, GLASS_KINDS, METAL_FINISHES } from "./metalAndGlass";
import { WINDOW_GLASS } from "./windowLights";

const PALE = 0xb8bcbd;
const brightnessOf = ({ color }: MeshStandardMaterial): number => color.getHSL({ h: 0, s: 0, l: 0 }).l;

describe("metal", () => {
  it("mirrors like metal only where the metal itself is bare", () => {
    const metalness = Object.fromEntries(METAL_FINISHES.map((finish) => [finish, createMetal({ finish, color: PALE }).metalness]));
    expect(metalness).toEqual({ bare: 1, brushed: 1, painted: 0, weathered: 0 });
  });

  it("grows duller with wear, whatever the finish", () => {
    for (const finish of METAL_FINISHES) expect(createMetal({ finish, color: PALE, wear: 1 }).roughness).toBeGreaterThan(createMetal({ finish, color: PALE, wear: 0 }).roughness);
  });

  it("keeps the color it was given", () => {
    for (const finish of METAL_FINISHES) expect(createMetal({ finish, color: PALE }).color).toEqual(new Color(PALE));
  });

  it("refuses wear outside of 0 to 1", () => {
    expect(() => createMetal({ finish: "painted", color: PALE, wear: 1.2 })).toThrow(/wear/);
  });

  it("compiles one program for each finish, not one for each building", () => {
    const keyOf = (finish: (typeof METAL_FINISHES)[number], color: number): string => createMetal({ finish, color }).customProgramCacheKey();
    expect(keyOf("weathered", PALE)).toBe(keyOf("weathered", 0x552211));
    expect(new Set(METAL_FINISHES.map((finish) => keyOf(finish, PALE))).size).toBe(METAL_FINISHES.length);
  });
});

describe("glass", () => {
  it("lets one see through clear glass only", () => {
    expect(GLASS_KINDS.filter((kind) => createGlass({ kind, color: PALE }).transparent)).toEqual(["clear"]);
  });

  it("scatters what it mirrors when frosted or cast in channels", () => {
    const roughness = Object.fromEntries(GLASS_KINDS.map((kind) => [kind, createGlass({ kind, color: PALE }).roughness]));
    expect(Math.min(roughness["frosted"] ?? 0, roughness["channel"] ?? 0)).toBeGreaterThan(3 * Math.max(roughness["clear"] ?? 1, roughness["tinted"] ?? 1, roughness["mirror"] ?? 1));
  });

  it("lights up in the evening where one can look in through a window", () => {
    expect(GLASS_KINDS.filter((kind) => createGlass({ kind, color: PALE }).name === WINDOW_GLASS)).toEqual(["tinted", "mirror"]);
  });

  it("is a physical surface with the color it was given", () => {
    for (const kind of GLASS_KINDS) {
      const glass = createGlass({ kind, color: PALE });
      expect(glass).toBeInstanceOf(MeshPhysicalMaterial);
      expect(brightnessOf(glass)).toBeCloseTo(brightnessOf(new MeshStandardMaterial({ color: PALE })));
    }
  });
});
