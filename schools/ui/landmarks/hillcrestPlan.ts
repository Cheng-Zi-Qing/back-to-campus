import type { Plot } from "../../../src/architecture/facade";
import { ringOf } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const HILLCREST_ID = 119109778;
export const HALL_FOOT = -4;
export const MARKET_FOOT = -15;
export const TOP = { wing: 15.3, middle: 18.1, tower: 21.1, annex: 9, low: 6.3, end: 12.2 } as const;

const outlineOf = (corners: readonly (readonly [number, number])[]): readonly PlanPoint[] => corners.map(([x, z]) => ({ x, z }));

export const NORTH_WING = outlineOf([[-608.1, 149.8], [-566.5, 149.8], [-566.5, 162], [-608.1, 162]]);
export const NORTH_HEAD = outlineOf([[-568, 150.9], [-562.7, 150.9], [-553.6, 160.6], [-553.6, 163.6], [-560.4, 170.9], [-566.5, 170.9], [-573.9, 162.2], [-573.9, 156]]);
export const PORCH = outlineOf([[-568, 149.7], [-564.4, 149.7], [-561, 150.8], [-556.3, 150.7], [-555.3, 152], [-555.3, 155.6], [-556.9, 157.6], [-553.5, 161.4], [-553.5, 165.3], [-560, 165.3]]);
export const NORTH_ANNEX = outlineOf([[-567, 148.5], [-564.6, 146.8], [-560.8, 150.9], [-564, 152], [-567, 152]]);
export const EAST_ANNEX = outlineOf([[-553.6, 159.4], [-551.5, 160.3], [-549.8, 161.9], [-553.6, 165.4]]);
export const STEM_NORTH = outlineOf([[-566.5, 166], [-553.6, 163], [-553.6, 200], [-566.5, 200]]);
export const STEM_MIDDLE = outlineOf([[-566.5, 200], [-553.6, 200], [-553.6, 217], [-566.5, 217]]);
export const TOWER = outlineOf([[-566.4, 215.8], [-553.2, 215.8], [-550.5, 218.8], [-550.5, 232.3], [-552.8, 234.7], [-566.4, 234.7], [-569.8, 231.7], [-569.8, 218.8]]);
export const WEST_WING = outlineOf([[-593, 219.2], [-568, 219.2], [-568, 231.7], [-593, 231.7]]);
export const STEM_LOWER = outlineOf([[-566.6, 233], [-553.8, 233], [-553.8, 250], [-566.6, 250]]);
export const STEM_SOUTH = outlineOf([[-566.6, 250], [-553.8, 250], [-553.8, 284], [-569.6, 280.5], [-569.6, 278.9], [-566.6, 275.6]]);
export const SOUTH_WING = outlineOf([[-602.3, 275.2], [-524.6, 285.1], [-526.2, 298.6], [-603.9, 288.8]]);
export const SOUTH_END = outlineOf([[-524.8, 285.3], [-518.2, 286.1], [-519.6, 299.4], [-526.3, 298.5]]);
export const LINK = outlineOf([[-551, 223.4], [-548.8, 223.4], [-548.8, 227.6], [-551, 227.6]]);
export const BOILER_ROOM: Plot = { x: [-588.3, -574.7], z: [210, 219.3] };

export const MARKET = {
  hall: { x: [-512.3, -503.7], z: [210.2, 239.1] },
  hallRear: { x: [-530.4, -512.3], z: [211.8, 237.1] },
  northTier: { x: [-524.5, -510], z: [203.7, 211.9] },
  southTier: { x: [-524.5, -511.5], z: [237, 244.9] },
  westTier: { x: [-543.7, -530.3], z: [211.6, 237.1] },
  crown: { x: [-543.6, -530.4], z: [217.6, 230.8] },
  northWest: { x: [-543.8, -524.4], z: [203.6, 211.7] },
  northWing: { x: [-530.6, -510], z: [187.3, 210.3] },
  southWest: { x: [-543.8, -524.4], z: [237, 245] },
  southWing: { x: [-531, -511.4], z: [239, 261.7] },
  bridge: { x: [-549, -543.6], z: [223.3, 227.6] },
} as const satisfies Readonly<Record<string, Plot>>;

export const hillcrestWalls: readonly Ring[] = [
  ...[NORTH_WING, NORTH_HEAD, PORCH, NORTH_ANNEX, EAST_ANNEX, STEM_NORTH, STEM_MIDDLE, TOWER, WEST_WING, STEM_LOWER, STEM_SOUTH, SOUTH_WING, SOUTH_END].map((outline) => outline.map(({ x, z }) => [x, z] as const)),
  ...[BOILER_ROOM, ...Object.values(MARKET)].map(ringOf),
];
