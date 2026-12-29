export const GLASSES = ["full", "beak", "band"] as const;
export const LIGHT_LINES = ["edge", "halo", "spine"] as const;
export type Glass = (typeof GLASSES)[number];
export type LightLine = (typeof LIGHT_LINES)[number];

export type HelmetStyle = Readonly<{
  glass: Glass;
  lights: readonly LightLine[];
  tail: number;
  jaw: number;
  bars: number;
  stripes: number;
  fins: number;
  vents: number;
  gloss: number;
  glow: number;
  shell: number;
  mirror: number;
  light: number;
  metal: number;
  accent: number;
}>;

export const STYLE_RANGES = { tail: [0, 1], jaw: [0, 1], bars: [0, 3], stripes: [0, 2], fins: [0, 2], vents: [0, 4], gloss: [0, 1], glow: [0, 4] } as const satisfies Partial<Record<keyof HelmetStyle, readonly [number, number]>>;
export type StyleRange = keyof typeof STYLE_RANGES;

const GOLD = 0xffb224;
const SCHOOL_GOLD = 0xdfa011;
const STEEL = 0x5a5e67;

export const HELMET_STYLES = {
  campus: { glass: "beak", lights: ["edge"], tail: 0, jaw: 0.85, bars: 3, stripes: 2, fins: 2, vents: 4, gloss: 0.7, glow: 2, shell: 0x1d1e22, mirror: 0xd89c28, light: GOLD, metal: STEEL, accent: SCHOOL_GOLD },
  raptor: { glass: "beak", lights: ["edge"], tail: 0.8, jaw: 0.8, bars: 2, stripes: 1, fins: 0, vents: 3, gloss: 0.15, glow: 2, shell: 0x1b1c20, mirror: 0x3a3d45, light: GOLD, metal: STEEL, accent: SCHOOL_GOLD },
  orbit: { glass: "full", lights: ["halo"], tail: 0.3, jaw: 0.2, bars: 1, stripes: 2, fins: 0, vents: 0, gloss: 0.9, glow: 2.4, shell: 0x17181b, mirror: 0x4a4d56, light: GOLD, metal: STEEL, accent: SCHOOL_GOLD },
  racer: { glass: "band", lights: ["edge"], tail: 1, jaw: 1, bars: 3, stripes: 2, fins: 2, vents: 4, gloss: 0.7, glow: 2, shell: 0x1d1e22, mirror: 0xd89c28, light: GOLD, metal: STEEL, accent: SCHOOL_GOLD },
  stealth: { glass: "full", lights: [], tail: 0.6, jaw: 1, bars: 2, stripes: 0, fins: 1, vents: 0, gloss: 0, glow: 0, shell: 0x141518, mirror: 0xd89c28, light: GOLD, metal: STEEL, accent: SCHOOL_GOLD },
} as const satisfies Readonly<Record<string, HelmetStyle>>;
export type HelmetStyleName = keyof typeof HELMET_STYLES;
