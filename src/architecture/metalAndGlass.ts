import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import type { MeshPhysicalMaterialParameters } from "three";
import { InvariantError } from "../invariant";
import { createWindowGlass } from "./windowGlass";
import { wearOff } from "./wornSurface";
import type { Wear } from "./wornSurface";

export const METAL_FINISHES = ["bare", "brushed", "painted", "weathered"] as const;
export const GLASS_KINDS = ["clear", "tinted", "mirror", "frosted", "channel"] as const;
export type MetalFinish = (typeof METAL_FINISHES)[number];
export type GlassKind = (typeof GLASS_KINDS)[number];
export type MetalLook = Readonly<{ finish: MetalFinish; color: number; wear?: number }>;
export type GlassLook = Readonly<{ kind: GlassKind; color: number }>;

type Finish = Readonly<{ metalness: 0 | 1; smooth: number; dull: number; stain: number }> & Pick<Wear, "tone" | "roughness">;
const FEW_YEARS = 0.35;

const FINISHES: Readonly<Record<MetalFinish, Finish>> = {
  bare: {
    metalness: 1, smooth: 0.24, dull: 0.5, stain: 0x6d6a64,
    tone: "diffuseColor.rgb *= 1.0 - uWear * 0.3 * wornBlotch;\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uStain, wornStreak * uWear * 0.6);",
    roughness: "roughnessFactor += (wornBlotch - 0.5) * 0.22;",
  },
  brushed: {
    metalness: 1, smooth: 0.36, dull: 0.56, stain: 0x77736b,
    tone: "diffuseColor.rgb *= 1.0 - uWear * 0.2 * wornBlotch;\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uStain, wornStreak * uWear * 0.4);",
    roughness: "roughnessFactor += (wornNoise(vec2(worn.x * 1.5, worn.y * 240.0)) - 0.5) * 0.34 * wornVisible(fwidth(worn.y * 240.0)) + (wornBlotch - 0.5) * 0.1;",
  },
  painted: {
    metalness: 0, smooth: 0.38, dull: 0.72, stain: 0x4a453d,
    tone: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * 1.15 + 0.03, wornBlotch * uWear * 0.35);\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uStain * 2.2, wornStreak * uWear * 0.45);",
    roughness: "roughnessFactor += (wornBlotch - 0.5) * 0.16 * uWear;",
  },
  weathered: {
    metalness: 0, smooth: 0.72, dull: 0.92, stain: 0x8f8078,
    tone: "diffuseColor.rgb *= mix(1.0, mix(0.55, 1.5, wornBlotch) * mix(0.94, 1.06, wornNoise3(vWornSpot * 24.0)), 0.35 + 0.65 * uWear);\ndiffuseColor.rgb = mix(diffuseColor.rgb, uStain * 0.42, wornStreak * uWear * 0.38);",
    roughness: "roughnessFactor -= wornStreak * uWear * 0.16;",
  },
};

export function createMetal({ finish, color, wear = FEW_YEARS }: MetalLook): MeshStandardMaterial {
  if (!(wear >= 0 && wear <= 1)) throw new InvariantError(`wear of metal goes from 0 to 1, not ${wear}`);
  const { metalness, smooth, dull, stain, tone, roughness } = FINISHES[finish];
  const material = new MeshStandardMaterial({ color, metalness, roughness: smooth + (dull - smooth) * wear, side: DoubleSide });
  return wearOff(material, { key: finish, amount: wear, stain, tone, roughness });
}

const CLEAR = { roughness: 0.03, transparent: true, opacity: 0.26, depthWrite: false } as const;
const FROSTED = { roughness: 0.42, ior: 1.5 } as const;
const CHANNEL = { roughness: 0.3, ior: 1.5 } as const;
const MIRROR: MeshPhysicalMaterialParameters = { metalness: 0.75, roughness: 0.04 };
const ROOM_BEHIND = "float wornRoom = wornNoise(vec2(worn.x * 0.28, floor(worn.y / 3.4) * 7.0)) * 0.6 + wornNoise(worn * vec2(0.7, 0.5)) * 0.4;\n";

export function createGlass({ kind, color }: GlassLook): MeshPhysicalMaterial {
  if (kind === "clear") return new MeshPhysicalMaterial({ color, ...CLEAR });
  if (kind === "tinted") return createWindowGlass({ color });
  if (kind === "mirror") return createWindowGlass({ color, ...MIRROR });
  if (kind === "frosted") {
    return wearOff(new MeshPhysicalMaterial({ color, ...FROSTED }), {
      key: "frosted", amount: 1, stain: 0x000000, tone: `${ROOM_BEHIND}diffuseColor.rgb *= mix(0.72, 1.12, wornRoom);`, roughness: "",
    });
  }
  return wearOff(new MeshPhysicalMaterial({ color, ...CHANNEL }), {
    key: "channel", amount: 1, stain: 0x000000,
    tone: `${ROOM_BEHIND}float wornChannel = worn.x / 0.26;
      float wornEdge = abs(fract(wornChannel) - 0.5) * 2.0;
      diffuseColor.rgb *= mix(0.6, 1.12, wornRoom) * mix(0.84, 1.12, wornHash(vec2(floor(wornChannel), 3.0)));
      diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.82, 1.0, wornEdge) * wornVisible(fwidth(wornChannel));`,
    roughness: "roughnessFactor += 0.25 * smoothstep(0.6, 1.0, wornEdge);",
  });
}
