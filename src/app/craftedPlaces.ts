import type { PlanPoint } from "../architecture/parts";
import type { Deck } from "../world/bridges";
import type { RailBlock } from "../world/railBlocks";
import type { Ring } from "../world/rings";
import type { LandmarkPlant, SchoolLandmarks } from "./schoolLandmarks";

export type PlaceGround = Readonly<{
  ownRoof?: readonly number[];
  ownWalls?: readonly number[];
  decks?: readonly Deck[];
  walls?: readonly Ring[];
  rails?: readonly RailBlock[];
  plants?: readonly LandmarkPlant[];
  lamps?: readonly PlanPoint[];
  ownedAreas?: readonly Ring[];
}>;
export type PlaceFiles<Place> = Readonly<Record<string, Place | undefined>>;
type Gathered = Required<Pick<SchoolLandmarks, "decks" | "walls" | "rails" | "plants" | "lamps" | "ownedAreas" | "withOwnRoof" | "withOwnWalls">>;

const NEAR_FILE = /\.near\.ts$/;
export const isNearFile = (file: string): boolean => NEAR_FILE.test(file);

export function placesInOrder<Place>(files: PlaceFiles<Place>): readonly (readonly [string, Place])[] {
  return Object.keys(files).toSorted().map((file) => {
    const place = files[file];
    if (place === undefined) throw new Error(`craftedPlaces.empty: ${file} does not export its place`);
    return [file, place];
  });
}

export function gatherPlaces(files: PlaceFiles<PlaceGround>): Gathered {
  const known = placesInOrder(files);
  const places = known.map(([, place]) => place);
  return {
    decks: places.flatMap(({ decks = [] }) => decks),
    walls: places.flatMap(({ walls = [] }) => walls),
    rails: places.flatMap(({ rails = [] }) => rails),
    plants: places.flatMap(({ plants = [] }) => plants),
    lamps: places.flatMap(({ lamps = [] }) => lamps),
    ownedAreas: places.flatMap(({ ownedAreas = [] }) => ownedAreas),
    withOwnRoof: madeOnce(known.map(([file, { ownRoof = [] }]) => [file, ownRoof])),
    withOwnWalls: madeOnce(known.map(([file, { ownWalls = [] }]) => [file, ownWalls])),
  };
}

function madeOnce(claims: readonly (readonly [string, readonly number[]])[]): ReadonlySet<number> {
  const makerOf = new Map<number, string>();
  for (const [file, ids] of claims) {
    for (const id of ids) {
      const other = makerOf.get(id);
      if (other !== undefined && other !== file) throw new Error(`craftedPlaces.twice: ${id} is made in ${other} and ${file}`);
      makerOf.set(id, file);
    }
  }
  return new Set(makerOf.keys());
}
