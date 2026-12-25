import { z } from "zod";
import { requirePresent } from "../invariant";

const areaSchema = z.object({ west: z.number(), east: z.number(), north: z.number(), south: z.number() });
const planPointSchema = z.tuple([z.number(), z.number()]);
const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/);
const bridgeLookSchema = z.object({
  railing: z.enum(["bars", "pickets"]).optional(),
  color: colorSchema.optional(),
  hasBarrier: z.boolean().optional(),
  arches: z.number().int().positive().optional(),
  piers: z.number().int().nonnegative().optional(),
});
export type BridgeLook = z.infer<typeof bridgeLookSchema>;
const deckSchema = z.array(z.tuple([z.number(), z.number().nullable(), z.number()]));
const wallLookSchema = z.object({
  wall: z.enum(["brick", "stone", "rubble", "concrete", "metal", "siding"]),
  tint: colorSchema,
  windows: z.enum(["sash", "pair", "tall", "punched", "small", "narrow", "band", "ribbon", "strip", "glazed", "few", "high", "hall", "none"]),
  bayMeters: z.number().positive().optional(),
  panelJoints: colorSchema.optional(),
});
const compassSchema = z.enum(["north", "east", "south", "west"]);
const shareSchema = z.number().min(0).max(1);
const roofShapeSchema = z.object({ ridge: z.enum(["eastWest", "northSouth"]).optional(), pitch: z.number().positive(), wallMeters: z.number().positive(), overhang: z.number().positive() });
const gableEndSchema = z.object({ tint: colorSchema.optional(), isClosed: z.boolean().optional(), windows: z.object({ count: z.number().int().positive(), width: z.number().positive(), height: z.number().positive() }) });
const sideLookSchema = wallLookSchema.extend({ facing: z.array(compassSchema).min(1), isOutermost: z.boolean().optional() });
const dormersSchema = z.object({ count: z.number().int().positive(), width: z.number().positive(), height: z.number().positive() });
const roofTrussSchema = z.object({ module: z.number().positive(), height: z.number().positive(), tint: colorSchema });
const lookSchema = wallLookSchema.extend({ trim: colorSchema.optional(), porch: z.enum(["none", "full", "portico", "balcony", "piers", "tapered", "enclosed"]).optional(), porchTint: colorSchema.optional(), porchMeters: z.number().positive().optional(), hasPorchRailing: z.boolean().optional(), brackets: colorSchema.optional(), porchEnds: z.tuple([shareSchema, shareSchema]).optional(), doorAt: shareSchema.optional(), roofShape: roofShapeSchema.optional(), gableEnd: gableEndSchema.optional(), chimney: z.object({ x: z.number(), z: z.number(), above: z.number() }).optional(), dormers: dormersSchema.optional(), floorLines: colorSchema.optional(), lowerWall: z.object({ tint: colorSchema, meters: z.number().positive(), isGrooved: z.boolean().optional() }).optional(), gables: z.object({ pitch: z.number().positive(), facing: z.array(compassSchema).min(1).optional() }).optional(), friezeMeters: z.number().positive().optional(), floorMeters: z.number().positive().optional(), roofTruss: roofTrussSchema.optional(), base: wallLookSchema.optional(), sides: z.array(sideLookSchema).optional() });
const facadeSchema = z.enum(["redBrick", "limestone", "darkBrick", "concrete"]);

const buildingTypeSchema = z.enum(["house", "apartment", "shop", "campus", "block", "garage", "shelter", "ramp", "church", "industrial", "stand", "venue", "skywalk", "canopy"]);

const speciesSchema = z.enum(["broadleaf", "evergreen", "ginkgo", "pine", "spruce", "maple", "oak", "elm", "honeylocust", "shrub"]);

const tierSlopeSchema = z.object({ ridge: z.tuple([z.number(), z.number()]), isHipped: z.boolean(), pitch: z.number().positive(), eaves: z.number(), middle: z.number() });

const buildingSchema = z.object({
  id: z.number(),
  name: z.string().nullable(),
  ring: z.array(planPointSchema).min(3),
  ground: z.number(),
  eaves: z.number(),
  roof: z.number(),
  facade: facadeSchema,
  look: lookSchema.nullable().optional(),
  floorMeters: z.number().nullable().optional(),
  roofPitch: z.number().positive().nullable().optional(),
  roofForm: z.object({ ridge: z.tuple([z.number(), z.number()]), isHipped: z.boolean() }).nullable().optional(),
  isLandmark: z.boolean(),
  isRoofMeasured: z.boolean(),
  isRoofClear: z.boolean().optional(),
  isOpenRoof: z.boolean(),
  type: buildingTypeSchema,
  street: planPointSchema.nullable(),
  roofColor: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  isPitched: z.boolean(),
  gates: z.array(planPointSchema).optional(),
  doors: z.array(planPointSchema).optional(),
  year: z.number().nullable(),
  address: z.string().nullable(),
  isUniversity: z.boolean(),
  tiers: z.array(z.object({ ring: z.array(planPointSchema).min(3), base: z.number(), top: z.number(), slope: tierSlopeSchema.nullable().optional() })),
  pillars: z.array(planPointSchema).optional(),
  roofBoxes: z.array(z.object({ ring: z.array(planPointSchema).min(3), base: z.number(), top: z.number() })).optional(),
});

const placeSchema = z.object({
  id: z.string(),
  name: z.string(),
  note: z.string(),
  detail: z.enum(["crafted", "planned", "measured"]),
  x: z.number(),
  z: z.number(),
  heading: z.number(),
  pitch: z.number(),
});

const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/);

const mapSchema = z.object({
  id: z.string(),
  name: z.string(),
  areaMeters: areaSchema,
  aerialMeters: areaSchema,
  lampArea: areaSchema,
  terrainCuts: z.array(z.array(planPointSchema).min(3)),
  signColors: z.object({ stone: hexColorSchema, panel: hexColorSchema, lettering: hexColorSchema, accent: hexColorSchema, wordmark: z.string().optional() }),
  water: z.discriminatedUnion("look", [z.object({ look: z.literal("river"), silt: hexColorSchema, shade: hexColorSchema }), z.object({ look: z.literal("lake"), shallow: hexColorSchema, middle: hexColorSchema, deep: hexColorSchema })]),
  signs: z.array(z.object({ building: z.number(), x: z.number(), z: z.number(), facing: planPointSchema, title: z.string().optional(), address: z.string().optional(), scale: z.number().positive().optional() })),
  places: z.array(placeSchema).min(1),
  grounds: z.array(z.object({ name: z.string(), ring: z.array(planPointSchema).min(3) })).default([]),
  waterLevel: z.number(),
  buildings: z.array(buildingSchema),
  trees: z.array(z.object({ x: z.number(), z: z.number(), height: z.number(), crownRadius: z.number(), crownBase: z.number().optional(), species: speciesSchema })),
  lines: z.array(
    z.object({ kind: z.string(), bridge: z.boolean(), tunnel: z.boolean(), width: z.number(), points: z.array(planPointSchema), deck: deckSchema.optional(), lanes: z.number().int().positive().nullable(), oneway: z.boolean(), crossing: z.enum(["zebra", "lines", "none"]).nullable(), surface: z.string().nullable().optional(), bridgeLook: bridgeLookSchema.optional() }),
  ),
  kerbs: z.array(z.array(planPointSchema).min(2)),
  ramps: z.array(z.tuple([z.number(), z.number(), z.number()])),
  lots: z.array(z.array(planPointSchema).min(3)),
  stalls: z.array(z.object({ start: planPointSchema, step: planPointSchema, depth: planPointSchema, stalls: z.number().int().positive() })),
  quays: z.array(z.array(z.tuple([z.number(), z.number(), z.number()])).min(2)),
  retainingWalls: z.array(z.object({ look: z.enum(["stone", "concrete", "brick"]), hasRailing: z.boolean().default(false), fill: z.number().positive().default(2.9), stations: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])).min(2) })).default([]),
  rocks: z.array(z.tuple([z.number(), z.number(), z.number().positive()])),
  rails: z.array(z.object({ bridge: z.boolean(), points: z.array(planPointSchema), deck: deckSchema.optional(), bridgeLook: bridgeLookSchema.optional() })),
});

export type Area = z.infer<typeof areaSchema>;
export type Place = z.infer<typeof placeSchema>;
export type Building = z.infer<typeof buildingSchema>;
export type BuildingType = z.infer<typeof buildingTypeSchema>;
export type FacadeStyle = z.infer<typeof facadeSchema>;
export type MapSummary = z.infer<typeof mapSchema>;
export type MapPackage = Readonly<{ summary: MapSummary; terrain: Int16Array; roofs: Int16Array; aerialUrl: string; groundUrl: string; roadsUrl: string }>;

export class MapMissingError extends Error {}

export async function loadMapPackage(schoolId: string): Promise<MapPackage> {
  const base = `/schools/${schoolId}`;
  const [summary, terrain, roofs] = await Promise.all([
    fetchFile(`${base}/map.json`).then(async (response) => mapSchema.parse(await response.json())),
    fetchHeights(`${base}/terrain.i16`),
    fetchHeights(`${base}/roofs.i16`),
  ]);
  return { summary, terrain, roofs, aerialUrl: `${base}/aerial.jpg`, groundUrl: `${base}/ground.png`, roadsUrl: `${base}/roads.png` };
}

async function fetchHeights(url: string): Promise<Int16Array> {
  if (!import.meta.env["VITE_PACKED_HEIGHTS"]) return new Int16Array(await (await fetchFile(url)).arrayBuffer());
  const { body } = await fetchFile(`${url}.gz`);
  return new Int16Array(await new Response(requirePresent(body, "packed heights").pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

async function fetchFile(url: string): Promise<Response> {
  const response = await fetch(url);
  if (response.headers.get("content-type")?.startsWith("text/html")) throw new MapMissingError(`Map file ${url} has not been built`);
  if (!response.ok) throw new Error(`Map file ${url} failed with status ${response.status}`);
  return response;
}
