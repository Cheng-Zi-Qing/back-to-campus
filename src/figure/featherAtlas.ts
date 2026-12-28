import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, SRGBColorSpace } from "three";

const { clamp, smoothstep } = MathUtils;
const TILE = { wide: 64, long: 256 } as const;
const VARIANTS = 3;
const ACROSS = 9;
const INSET = 0.05;
const SHARPNESS = 8;

type Spot = Readonly<{ aside: number; share: number; variant: number }>;
type Paint = (spot: Spot) => Color;

const mixed = (from: Color, to: number, share: number): Color => from.clone().lerp(new Color(to), clamp(share, 0, 1));
const between = (value: number, from: number, to: number, soft = 0.015): number => smoothstep(value, from - soft, from + soft) * (1 - smoothstep(value, to - soft, to + soft));
export const speck = (a: number, b: number): number => {
  const wild = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return wild - Math.floor(wild);
};

function barsAt({ aside, share, variant }: Spot, { times, broad }: Readonly<{ times: number; broad: number }>): number {
  const wobble = 0.12 * Math.sin(share * 23 + variant * 2.1) + 0.3 * Math.abs(aside);
  return smoothstep(Math.cos((share * times - wobble + variant * 0.17) * Math.PI * 2), 1 - broad * 2 - 0.2, 1 - broad * 2 + 0.2);
}
const rimAt = ({ aside, share }: Spot, from = 0.95): number => Math.max(smoothstep(share + 0.03 * aside * aside, from, from + 0.025), 0.7 * smoothstep(Math.abs(aside), 0.86, 0.97) * smoothstep(share, 0.35, 0.6));

const flightOver = (ground: number, tipFrom: number): Paint => (spot) => {
  const barred = mixed(new Color(ground), 0x38281c, 0.82 * barsAt(spot, { times: 7.5, broad: 0.27 }));
  const dark = mixed(barred, 0x211915, 0.95 * smoothstep(spot.share, tipFrom, tipFrom + 0.1));
  return mixed(dark, 0xc6a882, 0.75 * rimAt(spot, 0.965) * (tipFrom < 0.7 ? 0.15 : 1));
};
const flightUnder = (tipFrom: number): Paint => (spot) => {
  const barred = mixed(new Color(0xe3d6bf), 0x7a6450, 0.72 * barsAt(spot, { times: 9, broad: 0.15 }) * smoothstep(Math.abs(spot.aside), 0.02, 0.16));
  const dark = mixed(barred, 0x2a211c, 0.88 * smoothstep(spot.share, tipFrom, tipFrom + 0.05));
  return mixed(dark, 0xd9c8ab, 0.7 * rimAt(spot, 0.97) * (tipFrom < 0.7 ? 0 : 1));
};
const edged = (ground: number, edge: number, strength: number): Paint => (spot) => {
  const centre = mixed(new Color(ground), 0x2b1e15, 0.55 * (1 - smoothstep(Math.abs(spot.aside), 0.05, 0.5)) * smoothstep(spot.share, 0.2, 0.7));
  return mixed(centre, edge, strength * rimAt(spot, 0.9));
};
const mottled = (paint: Paint, pale: number, strength: number): Paint => (spot) => {
  const patch = between(spot.share, 0.45 + 0.06 * spot.variant, 0.8, 0.07) * smoothstep(Math.abs(spot.aside), 0.14, 0.34) * (1 - smoothstep(Math.abs(spot.aside), 0.72, 0.9));
  return mixed(paint(spot), pale, strength * patch * (spot.variant === 1 ? 0.5 : 1));
};
const streaked = (ground: number, streak: number, { wide, from }: Readonly<{ wide: number; from: number }>): Paint => ({ aside, share, variant }) => {
  const drop = wide * smoothstep(share, from, 0.8) * (1 - 0.75 * smoothstep(share, 0.86, 1)) * (0.75 + 0.25 * variant);
  return mixed(new Color(ground), streak, 0.92 * (1 - smoothstep(Math.abs(aside), drop - 0.06, drop + 0.08)) * smoothstep(share, from, from + 0.08));
};

const PAINTS = {
  secondaryOver: flightOver(0x8c6c4e, 0.86), secondaryUnder: flightUnder(0.87), primaryOver: flightOver(0x7d5f45, 0.84), primaryUnder: flightUnder(0.86), fingerOver: flightOver(0x71543c, 0.42), fingerUnder: flightUnder(0.5),
  covert: edged(0x543c29, 0xa88460, 0.85), covertPale: mottled(edged(0x5b412c, 0xb6946d, 0.85), 0xc4a47c, 0.4), lesser: edged(0x4d3625, 0x86623f, 0.75),
  lining: streaked(0xe2cfb0, 0xa06f45, { wide: 0.3, from: 0.3 }), patagium: edged(0x4a3122, 0x8a6040, 0.7), comma: ({ aside, share, variant }) => mixed(streaked(0xebe1ce, 0xb08a62, { wide: 0.16, from: 0.4 })({ aside, share, variant }), 0x33261d, 0.92 * smoothstep(share, 0.7, 0.78)),
  tailOver: (spot) => mixed(mixed(mixed(new Color(0x9c4a24), 0x7a3216, 0.5 * (1 - smoothstep(Math.abs(spot.aside), 0.02, 0.4))), 0x2c1a12, 0.92 * between(spot.share, 0.87, 0.915)), 0xe8c9a8, 0.8 * smoothstep(spot.share, 0.95, 0.975)),
  tailUnder: (spot) => mixed(mixed(new Color(0xe6c2a8), 0xcf9a78, 0.5 * smoothstep(spot.share, 0.4, 0.85)), 0x8a5b43, 0.7 * between(spot.share, 0.87, 0.915)),
  rump: (spot) => mixed(new Color(0x8f6040), 0x51331f, 0.8 * barsAt(spot, { times: 3, broad: 0.25 })),
  mantle: mottled(edged(0x4b3424, 0x9d7a55, 0.85), 0xb08d66, 0.4), back: edged(0x49321f, 0x93704c, 0.8), crown: streaked(0x9a6a40, 0x402a1a, { wide: 0.45, from: 0.1 }),
  breast: (spot) => mixed(new Color(0xf2ebdd), 0xd9c4a2, 0.45 * rimAt(spot, 0.88)), streak: streaked(0xf0e7d6, 0x4b3120, { wide: 0.34, from: 0.42 }), throat: streaked(0xe6d3b4, 0x6d452a, { wide: 0.3, from: 0.2 }),
} as const satisfies Readonly<Record<string, Paint>>;
export type FeatherKind = keyof typeof PAINTS;

const KINDS = Object.keys(PAINTS) as readonly FeatherKind[];
const DOWN = Math.ceil((KINDS.length * VARIANTS) / ACROSS);
const tileOf = (kind: FeatherKind, variant: number): Readonly<{ column: number; row: number }> => {
  const index = KINDS.indexOf(kind) * VARIANTS + (variant % VARIANTS);
  return { column: index % ACROSS, row: Math.floor(index / ACROSS) };
};

export function onAtlas(kind: FeatherKind, { aside, share, variant }: Spot): readonly [number, number] {
  const { column, row } = tileOf(kind, variant);
  const inside = (part: number): number => INSET + part * (1 - INSET * 2);
  return [(column + inside((aside + 1) / 2)) / ACROSS, (row + inside(share)) / DOWN];
}

function barbs({ aside, share }: Spot): number {
  const lines = Math.sin((share * TILE.long - Math.abs(aside) * 26) * 1.35);
  const split = speck(Math.floor(share * 46 - Math.abs(aside) * 5), aside > 0 ? 3 : 7);
  return (1 + 0.05 * lines) * (split > 0.93 ? 0.86 : 1) * (Math.abs(aside) < 0.045 ? 0.62 : 1) * (1 - 0.14 * (1 - smoothstep(Math.abs(aside), 0.04, 0.22)));
}

const PIXELS = { wide: TILE.wide * ACROSS, long: TILE.long * DOWN } as const;
type Tile = Readonly<{ kind: FeatherKind; variant: number; pixels: Uint8Array }>;

function paintTile(kind: FeatherKind, variant: number): Tile {
  const pixels = new Uint8Array(TILE.wide * TILE.long * 4).fill(255);
  const part = (at: number, size: number): number => clamp(((at + 0.5) / size - INSET) / (1 - INSET * 2), 0, 1);
  for (let y = 0; y < TILE.long; y++) {
    for (let x = 0; x < TILE.wide; x++) {
      const spot = { aside: part(x, TILE.wide) * 2 - 1, share: part(y, TILE.long), variant };
      const { r, g, b } = PAINTS[kind](spot).multiplyScalar(barbs(spot)).convertLinearToSRGB();
      pixels.set([r * 255, g * 255, b * 255], (y * TILE.wide + x) * 4);
    }
  }
  return { kind, variant, pixels };
}

export const atlasSteps = (): readonly (() => Tile)[] => KINDS.flatMap((kind) => Array.from({ length: VARIANTS }, (_, variant) => () => paintTile(kind, variant)));

export function drawFeatherAtlas(tiles: readonly Tile[] = atlasSteps().map((paint) => paint())): DataTexture {
  const pixels = new Uint8Array(PIXELS.wide * PIXELS.long * 4).fill(255);
  for (const { kind, variant, pixels: painted } of tiles) {
    const { column, row } = tileOf(kind, variant);
    for (let y = 0; y < TILE.long; y++) pixels.set(painted.subarray(y * TILE.wide * 4, (y + 1) * TILE.wide * 4), ((row * TILE.long + y) * PIXELS.wide + column * TILE.wide) * 4);
  }
  const atlas = new DataTexture(pixels, PIXELS.wide, PIXELS.long);
  atlas.colorSpace = SRGBColorSpace;
  atlas.magFilter = LinearFilter;
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.anisotropy = SHARPNESS;
  atlas.needsUpdate = true;
  return atlas;
}
