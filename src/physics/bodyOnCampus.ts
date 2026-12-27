import type { MapSummary } from "../world/mapPackage";
import { createCampusBody } from "./campusBody";
import type { BodyWorld, CampusBody } from "./campusBody";
import { campusSolids } from "./solids";
import type { SolidSources } from "./solids";

export const bodyOnCampus = (summary: MapSummary, { topAt, ...sources }: SolidSources & Pick<BodyWorld, "topAt">): Promise<CampusBody> =>
  createCampusBody({ terrain: sources.terrain, solids: campusSolids(summary, sources), waterLevel: summary.waterLevel, ...(topAt === undefined ? {} : { topAt }) });
