import type { Plot } from "../../../src/architecture/facade";
import type { PlanPoint } from "../../../src/architecture/parts";
import { planeThrough } from "../../../src/architecture/tiltedRoof";
import type { HeightAt } from "../../../src/architecture/tiltedRoof";

export const FOOT = 1;
export const COURT = 7;
export const STONE_TOP = 25;
export const COPPER = { from: 10.4, to: 15.2 } as const;
export const STONE_WING: Plot = { x: [-773, -741.3], z: [-206.5, -136] };
export const NORTH_BASE: Plot = { x: [-775.8, -752.5], z: [-210, -197] };
export const EAST_BASE: Plot = { x: [-746, -739.6], z: [-192, -139] };
export const CARVER_LINK: Plot = { x: [-763, -730], z: [-203, -192.4] };
export const LINK_TOP = 28.6;
export const PENTHOUSE: Plot = { x: [-765, -749], z: [-194, -139.8] };
export const PENTHOUSE_TOP = 29.1;
export const WEST_TOWER = { x: [-774, -763], z: [-139.5, -123.6] } as const satisfies Plot;
export const WEST_TOWER_TOP = 24.6;

export const BULGE: readonly PlanPoint[] = [
  { x: -770, z: -122.6 }, { x: -774.4, z: -122.8 }, { x: -775.7, z: -125.6 }, { x: -776.3, z: -128.8 }, { x: -776.5, z: -132 }, { x: -776.1, z: -135.2 }, { x: -775.1, z: -138.4 }, { x: -773, z: -141.5 },
];
export const LOBBY: Plot = { x: [-771.5, -764], z: [-123.8, -116.5] };
export const LOBBY_ROOF: Plot = { x: [-774.2, -764], z: [-123.6, -115.2] };

export const PROW: readonly PlanPoint[] = [{ x: -763, z: -134 }, { x: -741, z: -135.8 }, { x: -738.2, z: -129.8 }, { x: -766.6, z: -113.9 }, { x: -765.4, z: -122 }];
export const PROW_EAVE: readonly PlanPoint[] = [{ x: -766.5, z: -121 }, { x: -757.5, z: -121 }, { x: -757.2, z: -116.6 }, { x: -770.4, z: -109.6 }, { x: -768.6, z: -115.5 }];
export const PROW_EAVE_TOP = 25.1;
export const PROW_WALL_TOP = 27.3;
export const PROW_ROOF: readonly PlanPoint[] = [{ x: -763.5, z: -135.4 }, { x: -740, z: -137.4 }, { x: -736.4, z: -129.4 }, { x: -768, z: -112.6 }, { x: -766.4, z: -122 }];
export const prowRoofAt: HeightAt = planeThrough([{ x: -760, z: -134, y: 27.8 }, { x: -742, z: -129, y: 28.9 }, { x: -765, z: -115, y: 30 }]);

export type Wedge = Readonly<{ outline: readonly PlanPoint[]; heightAt: HeightAt }>;
export const WEDGES: readonly Wedge[] = [
  {
    outline: [{ x: -767.6, z: -113.4 }, { x: -747, z: -127 }, { x: -746.6, z: -104.9 }, { x: -752, z: -104.1 }, { x: -757.5, z: -104.1 }, { x: -763, z: -105 }, { x: -769, z: -107 }],
    heightAt: planeThrough([{ x: -766, z: -112, y: 17 }, { x: -752, z: -121, y: 16 }, { x: -748, z: -107, y: 19 }]),
  },
  {
    outline: [{ x: -746.6, z: -127 }, { x: -741, z: -130.4 }, { x: -737, z: -130 }, { x: -732.5, z: -124.8 }, { x: -728.4, z: -121.6 }, { x: -728.3, z: -118.2 }, { x: -731, z: -114.2 }, { x: -735, z: -110.9 }, { x: -739, z: -108.6 }, { x: -743, z: -107.1 }, { x: -746.6, z: -106.4 }],
    heightAt: planeThrough([{ x: -743, z: -125, y: 14 }, { x: -729, z: -118, y: 17 }, { x: -742, z: -110, y: 17 }]),
  },
];
export const GARDEN_BAY: readonly PlanPoint[] = [{ x: -755.5, z: -106 }, { x: -738, z: -110 }, { x: -736.8, z: -106.2 }, { x: -740.8, z: -103.9 }, { x: -746, z: -102.3 }, { x: -755, z: -101.9 }];
export const GARDEN_BAY_TOP = 12.5;
