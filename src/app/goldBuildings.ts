import type { Building } from "../world/mapPackage";
import { isInsideRing } from "../world/rings";
import type { Spot } from "./destinations";

export type GoldBuilding = Readonly<Pick<Building, "id" | "ring">>;

export const isGold = ({ isUniversity, isLandmark }: Readonly<Pick<Building, "isUniversity" | "isLandmark">>): boolean => isUniversity || isLandmark;

export const goldBuildings = <Kind extends GoldBuilding & Readonly<Pick<Building, "isUniversity" | "isLandmark">>>(buildings: readonly Kind[]): readonly Kind[] => buildings.filter(isGold);

export const goldBuildingAt = <Kind extends GoldBuilding>(gold: readonly Kind[], { x, z }: Spot): Kind | undefined => gold.find(({ ring }) => isInsideRing(ring, x, z));
