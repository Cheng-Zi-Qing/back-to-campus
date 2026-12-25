import { PAINTED_CLOUDS_URL } from "../look/drawnSky";
import type { Look } from "../look/look";
import { WEATHER } from "../atmosphere/weather";
import type { MapPackage } from "../world/mapPackage";
import { expectPictures } from "./loadPicture";
import { surfaceUrl } from "./materials/catalog";
import type { SurfaceMap, SurfaceName } from "./materials/catalog";

const FIRST_SURFACES: readonly SurfaceName[] = ["sidewalk", "asphalt", "bark", "memorialUnionBrick"];
const SURFACE_MAPS: readonly SurfaceMap[] = ["color", "normal", "rough"];

type MapPictures = Pick<MapPackage, "aerialUrl" | "groundUrl" | "roadsUrl">;

export const askForSky = (look: Look): void => expectPictures([WEATHER.day.sky.url, ...(look === "drawn" ? [PAINTED_CLOUDS_URL] : [])], "high");

export const askForFirstPictures = ({ aerialUrl, groundUrl, roadsUrl }: MapPictures): void =>
  expectPictures([aerialUrl, groundUrl, roadsUrl, ...FIRST_SURFACES.flatMap((name) => SURFACE_MAPS.map((map) => surfaceUrl(name, map)))], "low");
