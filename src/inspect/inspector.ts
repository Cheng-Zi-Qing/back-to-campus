import { MathUtils } from "three";
import type { PaneMark } from "./paneMarks";
import type { Camera, Object3D, Scene, Vector3, WebGLRenderer } from "three";
import type { Deck } from "../world/bridges";
import type { HeightGrid } from "../world/heightGrid";
import type { Ring } from "../world/rings";
import { leavesOverBridges } from "../world/treesBesideBridges";
import { lampFooting } from "../world/lampFooting";
import { plantFooting } from "../world/plantFooting";
import type { Part } from "../world/parts";
import type { WalkWorld } from "../walk/walker";
import { buried, deckFaults, footOf, swallowed, swallowedPlants } from "./placement";
import type { Fault } from "./placement";
import { colorsFromAbove } from "./colorsFromAbove";
import { crownsDrawn } from "./crowns";
import type { Crown } from "./crowns";
import { wallLights } from "./facades";
import type { WallView } from "./facades";
import { hazeOf, skyAt, skyInMirrors } from "./sky";
import type { Haze, SkyMoment } from "./sky";
import { drawFrames, savedWithout } from "./frame";
import type { FrameWork, Hidden, Saving } from "./frame";
import { edgesSeen } from "./sightlines";
import type { SeenEdge, Sight, SightLine } from "./sightlines";
import { lateShadows } from "./lateShadows";
import { groundPartsOf } from "../architecture/groundCover";
import { heightsFromAbove } from "./topView";
import type { Patch } from "./topView";
import { piercedDecks, walkFaults } from "./walkways";
import type { WalkFault } from "./walkways";

const SIGHT_METERS = 60;
const BESIDE_DECK_METERS = 25;
type Spot = Readonly<{ x: number; z: number }>;
type PlantedTree = Parameters<typeof leavesOverBridges>[0][number] & Parameters<typeof swallowedPlants>[0][number];
type Campus = Readonly<{
  renderer: WebGLRenderer; scene: Scene; terrain: HeightGrid; underfoot: HeightGrid; world: WalkWorld; growAround: (spot: Spot, meters: number) => void;
  solids: ReadonlySet<Object3D>; boards: readonly Object3D[]; covers: readonly Object3D[]; decks: readonly Deck[]; walls: readonly Ring[]; buildings: readonly Ring[]; trees: readonly PlantedTree[]; lamps: readonly Spot[]; signs: readonly Spot[]; walks: Parameters<typeof walkFaults>[0]; waterLevel: number;
  standAt: (sight: Sight | undefined) => void; draw: () => void; showWhole: () => void; effects: Readonly<Record<string, () => () => void>>; thingsOf: (part: Part) => readonly Object3D[]; camera: Camera; sun: Vector3; light: Vector3; blow: (seconds: number) => void; shadeAround: (spot: Vector3) => void; shineSun: (share: number) => void; markPanes: (mark: PaneMark) => void;
}>;
export type Inspector = Readonly<{ shineSun: (share: number) => void; markPanes: (mark: PaneMark) => void; lateShadows: (metersAhead: number) => number; standAt: (sight: Sight | undefined) => void; eye: () => readonly number[]; frame: (without: Hidden | undefined, frames: number) => FrameWork; effects: () => readonly string[]; saving: (effect: string, pairs: number) => Saving; walls: (views: readonly WallView[]) => number[]; colors: (spots: readonly Spot[], square: Readonly<{ meters: number; cells: number }>) => ReturnType<typeof colorsFromAbove>; edges: (view: Readonly<{ sight: Sight; lines: readonly SightLine[] }>) => SeenEdge[][]; heights: (patch: Patch, cellsPerMeter: number) => number[]; floors: (patch: Patch, cellsPerMeter: number) => number[]; faults: (patch: Patch) => Fault[]; walkways: () => WalkFault[]; crowns: () => Crown[]; sky: (seconds: number) => SkyMoment; mirrors: () => ReturnType<typeof skyInMirrors>; haze: () => Haze; shadowsOff: () => number; sunAngles: () => Readonly<{ heading: number; elevation: number }> }>;

export function createInspector({ renderer, scene, terrain, underfoot, world, growAround, solids, boards, covers, decks, walls, buildings, trees, lamps, signs, walks, waterLevel, standAt, draw, showWhole, effects, thingsOf, camera, sun, light, blow, shadeAround, shineSun, markPanes }: Campus): Inspector {
  const growOver = ({ west, east, north, south }: Patch): void => growAround({ x: (west + east) / 2, z: (north + south) / 2 }, Math.hypot(east - west, south - north) / 2);
  const heights = (patch: Patch, cellsPerMeter: number): number[] => {
    showWhole();
    growOver(patch);
    scene.updateMatrixWorld();
    return heightsFromAbove(renderer, { scene, solids, patch, cellsPerMeter });
  };
  return {
    shineSun,
    markPanes,
    standAt,
    eye: () => camera.position.toArray(),
    frame: (without, frames) => drawFrames(renderer, { draw, thingsOf }, { without, frames }),
    effects: () => Object.keys(effects),
    saving: (effect, pairs) => {
      const leaveOut = effects[effect];
      if (leaveOut === undefined) throw new Error(`unknown effect: ${effect}`);
      return savedWithout(renderer, { draw, leaveOut, now: () => performance.now() }, pairs);
    },
    edges: (view) => {
      showWhole();
      const [x, , z] = view.sight.eye;
      growAround({ x, z }, SIGHT_METERS);
      scene.updateMatrixWorld();
      return edgesSeen(renderer, { scene, solids: new Set([...solids, ...boards]) }, view);
    },
    colors: (spots, square) => {
      showWhole();
      return colorsFromAbove(renderer, { scene, groundAt: terrain.heightAt }, spots, square);
    },
    walls: (views) => {
      showWhole();
      return wallLights(renderer, { scene, hidden: covers }, views);
    },
    lateShadows: (metersAhead) => lateShadows(renderer, { draw, camera, shadeAround }, metersAhead),
    crowns: () => crownsDrawn(scene, terrain),
    sky: (seconds) => skyAt(renderer, { scene, sun, blow }, seconds),
    mirrors: () => skyInMirrors(renderer, { scene, sun, blow }),
    sunAngles: () => ({ heading: Math.atan2(-sun.x, -sun.z), elevation: MathUtils.radToDeg(Math.asin(sun.y)) }),
    shadowsOff: () => MathUtils.radToDeg(light.angleTo(sun)),
    haze: () => hazeOf(scene, camera.position.y - terrain.heightAt(camera.position.x, camera.position.z)),
    heights,
    floors: (patch, cellsPerMeter) => {
      showWhole();
      growOver(patch);
      const ground = groundPartsOf(scene).filter(({ visible }) => visible);
      for (const part of ground) part.visible = false;
      const measured = heights(patch, cellsPerMeter);
      for (const part of ground) part.visible = true;
      return measured;
    },
    walkways: () => {
      for (const { points } of decks) for (const spot of points) growAround(spot, BESIDE_DECK_METERS);
      scene.updateMatrixWorld();
      const leaves = leavesOverBridges(trees, decks, terrain.heightAt).map(({ x, z, height }) => ({ x, z, kind: "a tree grows through a bridge" as const, detail: `${height.toFixed(0)} m tall` }));
      return [...leaves, ...piercedDecks(decks, solids), ...walkFaults(walks, world, waterLevel)];
    },
    faults: ({ west, east, north, south }) => {
      const isWithin = ({ x, z }: Spot): boolean => x > west && x < east && z > north && z < south;
      const surfaces = { groundAt: underfoot.heightAt, surfaceAt: world.surfaceAt, isBlocked: world.isBlocked };
      const footing = { ...surfaces, groundAt: footOf(terrain, underfoot) };
      const lampSurfaces = { ...surfaces, groundAt: lampFooting(terrain, world.surfaceAt).heightAt };
      const [plants, posts] = [trees.filter(isWithin), lamps.filter(isWithin)];
      return [...deckFaults(decks, surfaces), ...swallowedPlants(plants, { walls, buildings }), ...buried("tree", plants, { ...surfaces, groundAt: plantFooting({ heightAt: footing.groundAt }, decks).heightAt }), ...swallowed("lamp", posts, walls), ...buried("lamp", posts, lampSurfaces), ...buried("sign", signs, footing)].filter(isWithin);
    },
  };
}
