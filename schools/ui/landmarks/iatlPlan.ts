import type { Plot } from "../../../src/architecture/facade";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Slope } from "../../../src/architecture/slantedBlock";
import { flatAt } from "../../../src/architecture/slantedBlock";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import type { Ring } from "../../../src/world/rings";

export const IATL_ID = 119103721;
export const IATL_SITE = createTurnedSite({ center: { x: -212.3, z: -290.2 }, turn: 0.52808 });
export const LEVEL = { foot: -16, ground: -14.48 } as const;

type Points = readonly (readonly [x: number, z: number])[];
const outlineOf = (points: Points): readonly PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const boxOf = (x: Plot["x"], z: Plot["z"]): readonly PlanPoint[] => cornersOf({ x, z });
const slope = (at: readonly [number, number], height: number, rise: readonly [number, number]): Slope => ({ at: { x: at[0], z: at[1] }, height, rise: { x: rise[0], z: rise[1] } });

export type Mass = Readonly<{ outline: readonly PlanPoint[]; slopes: readonly Slope[]; foot?: number }>;

export const STONE_NORTH: Plot = { x: [-170, -154.6], z: [-365.3, -341] };
export const STONE_SOUTH: Plot = { x: [-170, -154.6], z: [-298.3, -273.3] };
export const STONE_SCREEN: Plot = { x: [-157.2, -154.6], z: [-341, -298.3] };
export const STONE_WEST: Plot = { x: [-174.5, -170], z: [-365.3, -273.3] };
export const STONE_MIDDLE: Plot = { x: [-170, -157.2], z: [-341, -298.3] };
export const STEEL_EAST: Plot = { x: [-185.2, -174.5], z: [-336.3, -291] };

export const MIRROR_FRONT = [{ x: -198.5, z: -281.9 }, { x: -193.6, z: -273.7 }] as const;
export const MIRROR_BACK: PlanPoint = { x: -187.5, z: -296.9 };
const MIRROR: Mass = {
  outline: outlineOf([[-198.5, -281.9], [-190.6, -292.7], [-187, -290.6], [-183.9, -286.5], [-183, -282], [-183.6, -278.5], [-185.3, -275.4], [-188.5, -273.7], [-193.6, -273.7]]),
  slopes: [...flatAt(-4.6), slope([-198.5, -281.9], -7.9, [1.09, -0.65])],
};
const MIRROR_LINK: Mass = {
  outline: outlineOf([[-187.5, -296.9], [-184.9, -295.5], [-184.9, -291], [-187, -290.6], [-190.6, -292.7]]),
  slopes: [slope([-188, -294], -11.4, [0.7, 0.65]), ...flatAt(-7.6)],
};
export const mirrorMasses: readonly Mass[] = [MIRROR, MIRROR_LINK];

export const WEDGE_FRONT = [{ x: -180.2, z: -267.3 }, { x: -171.9, z: -267.2 }] as const;
export const WEDGE_BACK: PlanPoint = { x: -178.1, z: -273.3 };
export const straightSteelMasses: readonly Mass[] = [
  { outline: boxOf([-182.5, -174.5], [-291, -273.3]), slopes: [slope([-182, -280], -10.4, [0.29, 0])] },
  { outline: boxOf([-185.4, -182.4], [-291, -288.2]), slopes: flatAt(-8.9) },
  { outline: outlineOf([[-178.1, -273.3], [-174.4, -273.2], [-171.9, -267.2], [-180.2, -267.3]]), slopes: [slope([-179.5, -267], -7.7, [0.3, 0.42])] },
  { outline: boxOf([-174.6, -165.5], [-335.3, -318.5]), slopes: [slope([-171.8, 0], 9.1, [1.25, 0]), slope([-171.8, 0], 9.1, [-0.8, 0])], foot: 0 },
  { outline: boxOf([-169, -157], [-316, -301]), slopes: flatAt(4.3), foot: 0 },
  { outline: boxOf([-161, -157], [-333, -319]), slopes: flatAt(4.2), foot: 0 },
];

export const turnedMasses: readonly Mass[] = [
  { outline: outlineOf([[-12.5, -1.2], [-9.2, -12.3], [-0.2, -11], [-0.8, -2.2], [-2.7, -1.2]]), slopes: flatAt(-9.5) },
  { outline: boxOf([-6.4, -0.8], [-8.5, -2.2]), slopes: flatAt(-4.7) },
  { outline: boxOf([-4, 9], [-8.3, -1.2]), slopes: [slope([-4, 0], 1.1, [-0.108, 0])], foot: -4.8 },
  { outline: boxOf([-0.8, 19.5], [-15, 0.9]), slopes: flatAt(-4.7) },
  { outline: boxOf([9, 15], [-18.8, -14]), slopes: flatAt(-4.8) },
  { outline: boxOf([14.9, 26.4], [-25.3, -14]), slopes: flatAt(-4.7) },
  { outline: boxOf([9, 14.5], [-14.5, -2.6]), slopes: flatAt(0.5), foot: -4.8 },
  { outline: boxOf([14.8, 21.5], [-15.8, -3]), slopes: flatAt(10.8), foot: -4.8 },
  { outline: boxOf([20.5, 26], [-20, -8]), slopes: [slope([20.5, 0], 12.95, [0.12, 0])], foot: 3.7 },
  { outline: boxOf([19, 31.5], [-21.9, -2.6]), slopes: flatAt(3.8) },
  { outline: boxOf([31.4, 37.6], [-21.9, -12]), slopes: flatAt(-0.4) },
  { outline: boxOf([28, 35.2], [-4.5, -2.6]), slopes: flatAt(-0.4) },
  { outline: boxOf([26, 37.5], [-17, -4.4]), slopes: [slope([26, 0], 6.7, [0.2, 0])] },
];

const DRUM = { x: 13, z: -21, radius: 3.4, corners: 24 } as const;
export const DRUM_TOP = -0.5;
export const drumOutline: readonly PlanPoint[] = Array.from({ length: DRUM.corners }, (_, index) => {
  const angle = (index / DRUM.corners) * 2 * Math.PI;
  return { x: DRUM.x + DRUM.radius * Math.cos(angle), z: DRUM.z + DRUM.radius * Math.sin(angle) };
});
export const PORCH = { eaves: -10.9, top: -7.5 } as const;
export const porchOutline = outlineOf([[4.3, -19.5], [6.6, -25.8], [7.1, -28.1], [8.5, -29.7], [10.4, -30.6], [12.3, -29.8], [13.8, -27.7], [14.9, -25.2], [14.9, -15], [9, -15]]);
export const porchCrown: readonly PlanPoint[] = porchOutline.map(({ x, z }) => {
  const share = (DRUM.radius - 0.3) / Math.hypot(x - DRUM.x, z - DRUM.z);
  return { x: DRUM.x + (x - DRUM.x) * share, z: DRUM.z + (z - DRUM.z) * share };
});

const VAULT_WEST = { against: -154.6, north: -152.9, corner: -365.2, slant: 0.216 } as const;
export const vaultWestAt = (z: number): number => (z > VAULT_WEST.corner ? VAULT_WEST.against : VAULT_WEST.north + VAULT_WEST.slant * (VAULT_WEST.corner - z));
const VAULT = { middle: -332, crown: -4.7, sag: 0.00235, spring: -146, fall: 4.1, back: 0.05 } as const;
export const streetEdge = outlineOf([[-142.4, -372.5], [-141.7, -369.8], [-140.1, -363], [-138.6, -355.9], [-137.5, -344.4], [-136.7, -333.3], [-136.8, -323], [-137.8, -310.5], [-139.6, -298.8], [-141.7, -288.7]]);

function streetEdgeAt(z: number): number {
  const after = streetEdge.findIndex((point) => point.z >= z);
  const [from, to] = [streetEdge[Math.max(0, after - 1)], streetEdge[Math.max(1, after)]];
  if (from === undefined || to === undefined) return VAULT.spring;
  return from.x + ((to.x - from.x) * (z - from.z)) / (to.z - from.z);
}

export function vaultAt({ x, z }: PlanPoint): number {
  const crown = VAULT.crown - VAULT.sag * (z - VAULT.middle) ** 2;
  if (x < VAULT.spring) return crown - VAULT.back * Math.max(0, -150 - x);
  const share = (x - VAULT.spring) / (streetEdgeAt(z) - VAULT.spring);
  const fall = Math.max(0.6, VAULT.fall - (VAULT.crown - crown) * 0.85);
  return crown - fall * share ** 2;
}

const ringFrom = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
const standsOnGround = ({ foot }: Mass): boolean => foot === undefined;
const VAULT_PLAN = [{ x: vaultWestAt(-372.5), z: -372.5 }, ...streetEdge, { x: vaultWestAt(-288.7), z: -288.7 }];
export const iatlWalls: readonly Ring[] = [
  ...[STONE_NORTH, STONE_SOUTH, STONE_SCREEN, STONE_WEST, STONE_MIDDLE, STEEL_EAST].map((plot) => ringFrom(cornersOf(plot))),
  ...[...mirrorMasses, ...straightSteelMasses].filter(standsOnGround).map(({ outline }) => ringFrom(outline)),
  ringFrom(VAULT_PLAN),
  ...[...turnedMasses.filter(standsOnGround).map(({ outline }) => outline), porchOutline].map((outline) => IATL_SITE.ringAt(ringFrom(outline))),
];
