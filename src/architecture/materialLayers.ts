import type { Material } from "three";

type Layer = Readonly<{ kind: RegExp; pushedBack: number }>;

const ROOMS: Layer = { kind: /interior/i, pushedBack: 6 };
const BLINDS: Layer = { kind: /blind|curtain(?!glass)/i, pushedBack: 2 };
const GLASS: Layer = { kind: /glass|window|spandrel/i, pushedBack: 4 };
const WALLS: readonly Layer[] = [
  { kind: /brick/i, pushedBack: 0 },
  { kind: /concrete|block|stucco|rubble/i, pushedBack: -1 },
  { kind: /precast/i, pushedBack: -2 },
  { kind: /stone|ashlar|limestone|granite|slab|terracotta|panel|fluted|tile/i, pushedBack: -3 },
];
const SHEETS: Layer = { kind: /roof|shingle|paleMetal/i, pushedBack: -4 };
const TRIM: Layer = { kind: /./, pushedBack: -5 };
const LAYERS: readonly Layer[] = [ROOMS, BLINDS, GLASS, ...WALLS, SHEETS, TRIM];
const SLOPE_SHARE = 0.1;

const layerOf = (material: string): Layer => LAYERS.find(({ kind }) => kind.test(material)) ?? TRIM;
const isWindowInWall = (one: Layer, other: Layer): boolean => one === GLASS && WALLS.includes(other);

export const isInFront = (one: string, other: string): boolean => layerOf(one).pushedBack < layerOf(other).pushedBack;

export function isSettled(one: string, other: string): boolean {
  const [first, second] = [layerOf(one), layerOf(other)];
  return first !== second && !isWindowInWall(first, second) && !isWindowInWall(second, first);
}

export function inFirmLayer<Painted extends Material>(name: string, material: Painted): Painted {
  const { pushedBack } = layerOf(name);
  material.setValues({ polygonOffset: true, polygonOffsetFactor: pushedBack * SLOPE_SHARE, polygonOffsetUnits: pushedBack });
  return material;
}
