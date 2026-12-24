import { CanvasTexture, Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import type { BufferGeometry, Material } from "three";
import { ASHLAR_TILE_METERS, createAshlarTextures, createBandedStoneTextures, createGlassBlockTextures, createPaleStoneTextures, createPlankTextures, createShingleTextures, createWholeStoneTextures, GLASS_BLOCK_TILE_METERS, PLANK_TILE_METERS, SHINGLE_TILE_METERS, SMOOTH_TILE_METERS, WHOLE_TILE_METERS, createIronspotTextures, IRONSPOT_TILE_METERS, createRibbedPanelTextures, RIBBED_PANEL_TILE_METERS, CHANNEL_GLASS_TILE_METERS, createChannelGlassTextures, createMetalPanelTextures, METAL_PANEL_TILE_METERS, PERFORATED_STEEL, BUFF_BRICK, CHARCOAL_TILE, FORMED_CONCRETE, GRANITE_SLAB, LIMESTONE_PANEL, TAUPE_PANEL, TEAL_PANEL, BRONZE_PANEL, SCORED_BLOCK, ROSE_PANEL, RED_PANEL, SLATE_ROOF, GREEN_SHINGLE, WOOD_SHINGLE, PATINA_PANEL, SAND_PANEL, SLATE_PANEL, ZINC_PANEL } from "../../../src/architecture/stoneTextures";
import type { SurfaceTextures } from "../../../src/architecture/stoneTextures";
import { createWindowGlass } from "../../../src/architecture/windowGlass";
import { ROOM_SURFACE, WINDOW_BLIND } from "../../../src/architecture/windowLights";
import { weatherStone } from "../../../src/architecture/weathering";
import { requirePresent } from "../../../src/invariant";
import type { Random, RandomStreams } from "../../../src/random";
import type { HeightGrid } from "../../../src/world/heightGrid";
import type { Building } from "../../../src/world/mapPackage";
import { createOldCapitol } from "./oldCapitolMesh";
import type { Entrance, HallMaterial } from "./hallEntrances";
import { buildPentacrestHall, EAST_HALL, WEST_HALL } from "./pentacrestHall";
import type { HallStyle, Portico } from "./pentacrestHall";
import { buildWestTerrace, terracePlants, westTerraceDecks, westTerraceWalls } from "./westTerrace";
import type { TerraceMaterial } from "./westTerrace";
import { buildSeamansCenter, seamansWalls } from "./seamansCenter";
import { facadeMaterials } from "../../../src/architecture/facadeMaterials";
import { NAME_WALL } from "./seamansAnnex";
import { buildCapitolCenter, CAPITOL_CENTER_ID, capitolCenterWalls, MALL_SIGNS } from "./capitolCenter";
import { buildStanleyLobby, stanleyDecks, STANLEY_HALL_ID, stanleyWalls } from "./stanleyHall";
import { OFFICE_DOOR_PANEL, OFFICE_LETTERS } from "./capitolOfficeFront";
import { buildCarver, CARVER_ID, carverWalls } from "./carver";
import { buildCourthouse, COURTHOUSE_ID, courthouseDecks, courthouseWalls } from "./courthouse";
import { buildGraduateCollege, GRADUATE_COLLEGE_ID, GRADUATE_COLLEGE_MOTTO, graduateCollegeDecks, graduateCollegeWalls } from "./graduateCollege";
import { buildHancher, HANCHER_ID, hancherWalls } from "./hancher";
import { buildHansen, HANSEN_ID, HANSEN_LETTERS, hansenWalls } from "./hansen";
import { buildHardin, HARDIN_ID, hardinWalls } from "./hardin";
import { buildIndoorTrack, INDOOR_TRACK_ID, INDOOR_TRACK_SIGN, indoorTrackWalls } from "./indoorTrack";
import { createLettering, createSign } from "../../../src/architecture/lettering";
import { placedIn } from "../../../src/architecture/parts";
import { createKinnickField } from "./kinnickField";
import { buildKinnick, KINNICK_IDS, KINNICK_SIGNS, kinnickWalls } from "./kinnick";
import { buildMainLibrary, MAIN_LIBRARY_ID, mainLibraryWalls } from "./mainLibrary";
import { buildMemorialUnion, MEMORIAL_UNION_ID, memorialUnionWalls } from "./memorialUnion";
import { MEMORIAL_UNION_LETTERS, memorialUnionDecks } from "./memorialUnionEntrance";
import { buildChemistry, CHEMISTRY_ID, chemistryFront, chemistryWalls } from "./chemistry";
import { NAME_ON_DOOR } from "./chemistryPortico";
import { buildHalsey, HALSEY_ID, HALSEY_LETTERS, halseyWalls } from "./halsey";
import { halseyDecks } from "./halseySteps";
import { BIOMEDICAL_ID, biomedicalWalls, buildBiomedicalDiscovery } from "./biomedicalDiscovery";
import { CARVER_RESEARCH_ID, CARVER_RESEARCH_LETTERS, buildCarverResearch, carverResearchWalls } from "./carverResearch";
import { MEDICAL_EDUCATION_ID, buildMedicalEducation, medicalEducationWalls } from "./medicalEducation";
import { ARCADE_ID, COPPER_BRIDGE_ID, buildMedicalWalks, medicalWalkWalls } from "./medicalEducationWalks";
import { ECKSTEIN_IDS, buildEckstein, ecksteinWalls } from "./eckstein";
import { ECKSTEIN_LETTERS } from "./ecksteinEntrances";
import { MEDICINE_ADMINISTRATION_IDS, MEDICINE_ADMINISTRATION_LETTERS, buildMedicineAdministration, medicineAdministrationWalls } from "./medicineAdministration";
import { OLD_MEDICAL_EDUCATION_ID, buildOldMedicalEducation, oldMedicalEducationWalls } from "./medicalEducationOld";
import { BEDELL_ID, bedellWalls, buildBedell } from "./bedell";
import { buildHydraulicsLaboratory, HYDRAULICS_ID, hydraulicsWalls } from "./hydraulicsLaboratory";
import { buildPresidentsResidence, PRESIDENTS_RESIDENCE_ID, presidentsResidencePlants, presidentsResidenceWalls } from "./presidentsResidence";
import { BECKWITH_ID, beckwithDecks, beckwithWalls, buildBeckwithBoathouse } from "./beckwithBoathouse";
import { buildBoydTower, GENERAL_HOSPITAL_ID } from "./boydTower";
import { buildDanforthChapel, DANFORTH_ID, danforthPlants, danforthWalls } from "./danforthChapel";
import { buildTrowbridgeFront, TROWBRIDGE_ID, TROWBRIDGE_LETTERS } from "./trowbridgeHall";
import { buildMedicalLaboratoriesGate, MEDICAL_LABORATORIES_ID, MEDICAL_LABORATORIES_LETTERS, medicalLaboratoriesPlants, medicalLaboratoriesWalls } from "./medicalLaboratories";
import { buildCurrier, currierWalls } from "./currier";
import { CURRIER_ID } from "./currierPlan";
import { OBERMANN_ID, buildObermann, obermannWalls } from "./obermann";
import { createRubbleTextures } from "../../../src/architecture/rubble";
import { MEDICAL_EDUCATION_LETTERS } from "./medicalEducationHall";
import { BIOMEDICAL_LETTERS } from "./biomedicalLowRise";
import { buildPsychology, PSYCHOLOGY_ID, psychologyDecks, psychologyWalls } from "./psychology";
import { buildPharmacy, PHARMACY_ID, pharmacyWalls } from "./pharmacy";
import { buildVisualArts, VISUAL_ARTS_ID, visualArtsWalls } from "./visualArts";
import { buildVoxman, VOXMAN_ID, voxmanWalls } from "./voxman";
import { buildStanleyMuseum, STANLEY_MUSEUM_ID, STANLEY_MUSEUM_LETTERS, stanleyMuseumDecks, stanleyMuseumPlants, stanleyMuseumWalls } from "./stanleyMuseum";
import { buildPappajohn, PAPPAJOHN_ID, pappajohnDecks, pappajohnWalls } from "./pappajohn";
import { createParts } from "../../../src/architecture/partMeshes";
import type { SchoolLandmarks } from "../../../src/app/schoolLandmarks";
import { loadSurface } from "../../../src/assets/materials/loadSurface";
import type { Surface } from "../../../src/assets/materials/loadSurface";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

const OLD_CAPITOL_ID = 102239320;
export const SEAMANS_CENTER_ID = 125702885;
const LANDMARKS_WITH_OWN_ROOF: ReadonlySet<number> = new Set([OLD_CAPITOL_ID, SEAMANS_CENTER_ID, CAPITOL_CENTER_ID, HANCHER_ID, INDOOR_TRACK_ID, HANSEN_ID, HARDIN_ID, GRADUATE_COLLEGE_ID, PAPPAJOHN_ID, CARVER_ID, COURTHOUSE_ID, MEMORIAL_UNION_ID, MAIN_LIBRARY_ID, STANLEY_MUSEUM_ID, CHEMISTRY_ID, HALSEY_ID, VOXMAN_ID, VISUAL_ARTS_ID, PHARMACY_ID, PSYCHOLOGY_ID, BIOMEDICAL_ID, CARVER_RESEARCH_ID, MEDICAL_EDUCATION_ID, ARCADE_ID, COPPER_BRIDGE_ID, ...ECKSTEIN_IDS, ...MEDICINE_ADMINISTRATION_IDS, OLD_MEDICAL_EDUCATION_ID, OBERMANN_ID, CURRIER_ID, BEDELL_ID, DANFORTH_ID, HYDRAULICS_ID, PRESIDENTS_RESIDENCE_ID, BECKWITH_ID, ...KINNICK_IDS]);
const OLD_CAPITOL_CENTER = { x: -0.35, z: 0.08 } as const;

type Hall = Readonly<{ style: HallStyle; portico: Portico | null; bumpWestEdge: number; entrances: readonly Entrance[] }>;
const westDoors = (hasGrille: boolean): readonly Entrance[] => [{ side: "east", bays: [3, 11], kind: "framed", hasGrille }, { side: "west", bays: [7], kind: "arched", hasGrille: false }];
const END_DOORS: readonly Entrance[] = [{ side: "north", bays: [4], kind: "atGrade", hasGrille: false }, { side: "south", bays: [4], kind: "atGrade", hasGrille: false }];
const BOARD_CONCRETE_TINT = 0xa3a5a6;
const CAST_STONE_TINT = 0xf0e6d6;
const NO_BUMP = Number.POSITIVE_INFINITY;
const HALLS: ReadonlyMap<number, Hall> = new Map([
  [102239314, { style: WEST_HALL, portico: null, bumpWestEdge: NO_BUMP, entrances: westDoors(false) }],
  [102239316, { style: WEST_HALL, portico: null, bumpWestEdge: NO_BUMP, entrances: westDoors(true) }],
  [102239322, { style: EAST_HALL, portico: { x: 50.2, z: -66.2, width: 11.2, depth: 4.4 }, bumpWestEdge: 50.6, entrances: END_DOORS }],
  [180648307, { style: EAST_HALL, portico: { x: 48.1, z: 65.6, width: 11.2, depth: 4.4 }, bumpWestEdge: 48.3, entrances: END_DOORS }],
]);

const WEST_STEPS: Deck = { points: [{ x: -16.9, y: -0.62, z: 0.08 }, { x: -14, y: 1.9, z: 0.08 }], width: 10.8, kind: "path" };
const landmarkDecks: readonly Deck[] = [...westTerraceDecks(), WEST_STEPS, ...stanleyDecks, ...courthouseDecks, ...graduateCollegeDecks, ...pappajohnDecks, ...memorialUnionDecks, ...stanleyMuseumDecks, ...halseyDecks, ...psychologyDecks, ...beckwithDecks];
const landmarkWalls: readonly Ring[] = [...westTerraceWalls(), ...seamansWalls, ...capitolCenterWalls, ...stanleyWalls, ...hancherWalls, ...indoorTrackWalls, ...hansenWalls, ...hardinWalls, ...graduateCollegeWalls, ...pappajohnWalls, ...carverWalls, ...courthouseWalls, ...memorialUnionWalls, ...mainLibraryWalls, ...stanleyMuseumWalls, ...chemistryWalls, ...halseyWalls, ...voxmanWalls, ...visualArtsWalls, ...pharmacyWalls, ...psychologyWalls, ...biomedicalWalls, ...carverResearchWalls, ...medicalEducationWalls, ...medicalWalkWalls, ...ecksteinWalls, ...medicineAdministrationWalls, ...oldMedicalEducationWalls, ...obermannWalls, ...currierWalls, ...bedellWalls, ...danforthWalls, ...beckwithWalls, ...presidentsResidenceWalls, ...hydraulicsWalls, ...medicalLaboratoriesWalls, ...kinnickWalls];
const LANDMARKS_WITH_OWN_WALLS: ReadonlySet<number> = new Set([SEAMANS_CENTER_ID, CAPITOL_CENTER_ID, HANCHER_ID, INDOOR_TRACK_ID, HANSEN_ID, HARDIN_ID, GRADUATE_COLLEGE_ID, PAPPAJOHN_ID, CARVER_ID, COURTHOUSE_ID, MEMORIAL_UNION_ID, MAIN_LIBRARY_ID, STANLEY_MUSEUM_ID, CHEMISTRY_ID, HALSEY_ID, VOXMAN_ID, VISUAL_ARTS_ID, PHARMACY_ID, PSYCHOLOGY_ID, BIOMEDICAL_ID, CARVER_RESEARCH_ID, MEDICAL_EDUCATION_ID, ARCADE_ID, COPPER_BRIDGE_ID, ...ECKSTEIN_IDS, ...MEDICINE_ADMINISTRATION_IDS, OLD_MEDICAL_EDUCATION_ID, OBERMANN_ID, CURRIER_ID, BEDELL_ID, DANFORTH_ID, HYDRAULICS_ID, PRESIDENTS_RESIDENCE_ID, BECKWITH_ID, ...KINNICK_IDS]);
const landmarkPlants = [...terracePlants, ...stanleyMuseumPlants, ...medicalLaboratoriesPlants, ...danforthPlants, ...presidentsResidencePlants];

export const landmarks: SchoolLandmarks = { create: createLandmarks, decks: landmarkDecks, walls: landmarkWalls, plants: landmarkPlants, withOwnRoof: LANDMARKS_WITH_OWN_ROOF, withOwnWalls: LANDMARKS_WITH_OWN_WALLS };

async function createLandmarks(buildings: readonly Building[], terrain: HeightGrid, streamOf: RandomStreams): Promise<Group> {
  const group = new Group();
  const materials = hallMaterials(streamOf);
  const [paving, brick] = (await Promise.all([loadSurface("sidewalk"), loadSurface("mallBrick")])).map(tiledMaterial) as [MeshStandardMaterial, MeshStandardMaterial];
  for (const building of buildings) {
    const hall = HALLS.get(building.id);
    if (hall !== undefined) group.add(createHall({ building, hall, terrain, materials }));
  }
  if (buildings.some(({ id }) => id === OLD_CAPITOL_ID)) {
    const oldCapitol = createOldCapitol(streamOf("Old Capitol"));
    oldCapitol.position.set(OLD_CAPITOL_CENTER.x, 0, OLD_CAPITOL_CENTER.z);
    group.add(oldCapitol, createWestTerrace({ ...materials, paving, wholeStone: wholeStone(streamOf("whole stone")) }));
  }
  const facade = facadeMaterials({ ...materials, brick, brownBrick: tinted(brick, 0xa9b0ae), boardConcrete: tinted(paving, BOARD_CONCRETE_TINT), castStone: tinted(paving, CAST_STONE_TINT), agedStone: paleStone(streamOf("aged stone"), 0xcfc4b0), buffStone: stoneMaterial(createAshlarTextures(streamOf("buff stone")), { bumpScale: 3, tint: 0xe6cda6, tileMeters: ASHLAR_TILE_METERS }), ...curvedBandMaterials(streamOf), ...ironspotMaterials(streamOf), ...panelMaterials(streamOf), terracottaPanel: stoneMaterial(createRibbedPanelTextures(streamOf("ribbed panel")), { bumpScale: 2, tint: 0xffffff, tileMeters: RIBBED_PANEL_TILE_METERS }) });
  if (buildings.some(({ id }) => id === SEAMANS_CENTER_ID)) group.add(createParts(buildSeamansCenter(terrain.heightAt), facade), createNameWall());
  if (buildings.some(({ id }) => id === HANCHER_ID)) group.add(createParts(buildHancher(), facade));
  if (buildings.some(({ id }) => id === INDOOR_TRACK_ID)) group.add(createParts(buildIndoorTrack(), facade), createTrackSign());
  if (buildings.some(({ id }) => id === COURTHOUSE_ID)) group.add(createParts(buildCourthouse(), facade));
  if (buildings.some(({ id }) => id === KINNICK_IDS[0])) group.add(createParts(buildKinnick(), facade), ...KINNICK_SIGNS.map(createSign), createKinnickField(streamOf("football field")));
  if (buildings.some(({ id }) => id === HARDIN_ID)) group.add(createParts(buildHardin(), facade));
  if (buildings.some(({ id }) => id === GRADUATE_COLLEGE_ID)) group.add(createParts(buildGraduateCollege(), facade), createSign(GRADUATE_COLLEGE_MOTTO));
  if (buildings.some(({ id }) => id === PAPPAJOHN_ID)) group.add(createParts(buildPappajohn(), facade));
  if (buildings.some(({ id }) => id === MEMORIAL_UNION_ID)) group.add(createParts(buildMemorialUnion(), facade), createSign(MEMORIAL_UNION_LETTERS));
  if (buildings.some(({ id }) => id === MAIN_LIBRARY_ID)) group.add(createParts(buildMainLibrary(), facade));
  if (buildings.some(({ id }) => id === STANLEY_MUSEUM_ID)) group.add(createParts(buildStanleyMuseum(), facade), createSign(STANLEY_MUSEUM_LETTERS));
  if (buildings.some(({ id }) => id === HALSEY_ID)) group.add(createParts(buildHalsey(), facade), createSign(HALSEY_LETTERS));
  if (buildings.some(({ id }) => id === VOXMAN_ID)) group.add(createParts(buildVoxman(), facade));
  if (buildings.some(({ id }) => id === MEDICINE_ADMINISTRATION_IDS[0])) group.add(...buildMedicineAdministration().map((parts) => createParts(parts, facade)), ...MEDICINE_ADMINISTRATION_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === OLD_MEDICAL_EDUCATION_ID)) group.add(createParts(buildOldMedicalEducation(), facade));
  if (buildings.some(({ id }) => id === CURRIER_ID)) group.add(...buildCurrier().map((parts) => createParts(parts, facade)));
  if (buildings.some(({ id }) => id === MEDICAL_LABORATORIES_ID)) group.add(createParts(buildMedicalLaboratoriesGate(), facade), createSign(MEDICAL_LABORATORIES_LETTERS));
  if (buildings.some(({ id }) => id === TROWBRIDGE_ID)) group.add(createParts(buildTrowbridgeFront(), facade), ...TROWBRIDGE_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === DANFORTH_ID)) group.add(createParts(buildDanforthChapel(), facade));
  if (buildings.some(({ id }) => id === HYDRAULICS_ID)) group.add(createParts(buildHydraulicsLaboratory(), facade));
  if (buildings.some(({ id }) => id === PRESIDENTS_RESIDENCE_ID)) group.add(createParts(buildPresidentsResidence(), facade));
  if (buildings.some(({ id }) => id === BECKWITH_ID)) group.add(createParts(buildBeckwithBoathouse(), facade));
  if (buildings.some(({ id }) => id === GENERAL_HOSPITAL_ID)) group.add(createParts(buildBoydTower(), facade));
  if (buildings.some(({ id }) => id === BEDELL_ID)) group.add(...buildBedell().map((parts) => createParts(parts, facade)));
  if (buildings.some(({ id }) => id === OBERMANN_ID)) group.add(createParts(buildObermann(), facade));
  if (buildings.some(({ id }) => id === ECKSTEIN_IDS[0])) group.add(createParts(buildEckstein(), facade), ...ECKSTEIN_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === MEDICAL_EDUCATION_ID)) group.add(createParts(buildMedicalEducation(), facade), ...buildMedicalWalks().map((parts) => createParts(parts, facade)), ...MEDICAL_EDUCATION_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === CARVER_RESEARCH_ID)) group.add(createParts(buildCarverResearch(), facade), ...CARVER_RESEARCH_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === BIOMEDICAL_ID)) group.add(createParts(buildBiomedicalDiscovery(), facade), ...BIOMEDICAL_LETTERS.map(createSign));
  if (buildings.some(({ id }) => id === PSYCHOLOGY_ID)) group.add(createParts(buildPsychology(), facade));
  if (buildings.some(({ id }) => id === PHARMACY_ID)) group.add(createParts(buildPharmacy(), facade));
  if (buildings.some(({ id }) => id === VISUAL_ARTS_ID)) group.add(createParts(buildVisualArts(), facade));
  if (buildings.some(({ id }) => id === CHEMISTRY_ID)) group.add(createParts(buildChemistry(), facade), createChemistryName());
  if (buildings.some(({ id }) => id === CARVER_ID)) group.add(createParts(buildCarver(), facade));
  if (buildings.some(({ id }) => id === HANSEN_ID)) group.add(createParts(buildHansen(), facade), createHansenLetters());
  if (buildings.some(({ id }) => id === STANLEY_HALL_ID)) group.add(createParts(buildStanleyLobby(), facade));
  if (buildings.some(({ id }) => id === CAPITOL_CENTER_ID)) group.add(createParts(buildCapitolCenter(terrain.heightAt), facade), ...MALL_SIGNS.map(createMallSign), ...createOfficeLettering());
  return group;
}

function tiledMaterial({ color, normal, gain, tileMeters }: Surface): MeshStandardMaterial {
  for (const texture of [color, normal]) texture.repeat.setScalar(1 / tileMeters);
  return new MeshStandardMaterial({ map: color, normalMap: normal, color: new Color(gain.x, gain.y, gain.z), roughness: 0.92, side: DoubleSide });
}

function tinted(material: MeshStandardMaterial, tint: number): MeshStandardMaterial {
  const copy = material.clone();
  copy.color.multiply(new Color(tint));
  return copy;
}

const createWestTerrace = (materials: Readonly<Record<TerraceMaterial, Material>>): Group => createParts(buildWestTerrace(), materials);

type HallScene = Readonly<{ building: Building; hall: Hall; terrain: HeightGrid; materials: Readonly<Record<HallMaterial, Material>> }>;

function createHall({ building, hall, terrain, materials }: HallScene): Group {
  const ring = building.ring.filter(([x, z]) => !isPorchBump(hall, x, z));
  return createParts(buildPentacrestHall({ ring, top: building.eaves, groundAt: terrain.heightAt, style: hall.style, portico: hall.portico, entrances: hall.entrances }), materials);
}

const isPorchBump = ({ portico, bumpWestEdge }: Hall, x: number, z: number): boolean =>
  portico !== null && x > bumpWestEdge && Math.abs(z - portico.z) < 8.3;

const PALE_TINT = 0xf8eedf;

function stoneMaterial({ color, relief }: SurfaceTextures, { bumpScale, tint, tileMeters = SMOOTH_TILE_METERS }: Readonly<{ bumpScale: number; tint: number; tileMeters?: number }>): MeshStandardMaterial {
  for (const texture of [color, relief]) texture.repeat.setScalar(1 / tileMeters);
  return weatherStone(new MeshStandardMaterial({ map: color, bumpMap: relief, bumpScale, roughness: 0.93, color: tint, side: DoubleSide }));
}

function curvedBandMaterials(streamOf: RandomStreams): Readonly<Record<"shingleSteel" | "cypress" | "glassBlock", Material>> {
  const patterned = ({ color, relief }: SurfaceTextures, tileMeters: number): MeshStandardMaterial => {
    for (const texture of [color, relief]) texture.repeat.setScalar(1 / tileMeters);
    return new MeshStandardMaterial({ map: color, bumpMap: relief, bumpScale: 0.6, side: DoubleSide });
  };
  const steel = patterned(createShingleTextures(streamOf("steel shingles")), SHINGLE_TILE_METERS);
  steel.setValues({ roughness: 0.42, metalness: 0.45 });
  const cypress = patterned(createPlankTextures(streamOf("cypress boards")), PLANK_TILE_METERS);
  cypress.setValues({ roughness: 0.6, emissive: 0xb4622a, emissiveIntensity: 0.4 });
  const glassBlock = patterned(createGlassBlockTextures(streamOf("glass blocks")), GLASS_BLOCK_TILE_METERS);
  glassBlock.setValues({ roughness: 0.18, metalness: 0.1 });
  return { shingleSteel: steel, cypress, glassBlock };
}

function panelMaterials(streamOf: RandomStreams): Readonly<Record<"perforatedSteel" | "sandPanel" | "slatePanel" | "charcoalTile" | "formedConcrete" | "limestonePanel" | "graniteSlab" | "tealPanel" | "bronzePanel" | "scoredBlock" | "rosePanel" | "redPanel" | "slateRoof" | "greenShingle" | "woodShingle" | "rubbleStone" | "patinaPanel" | "taupePanel" | "buffBrick" | "zincPanel" | "paleChannelGlass", Material>> {
  const patterned = ({ color, relief }: SurfaceTextures, tileMeters: number): MeshStandardMaterial => {
    for (const texture of [color, relief]) texture.repeat.setScalar(1 / tileMeters);
    return new MeshStandardMaterial({ map: color, bumpMap: relief, bumpScale: 1, side: DoubleSide });
  };
  const perforatedSteel = patterned(createMetalPanelTextures(streamOf("perforated steel"), PERFORATED_STEEL), METAL_PANEL_TILE_METERS);
  perforatedSteel.setValues({ roughness: 0.55, metalness: 0.25 });
  const zincPanel = patterned(createMetalPanelTextures(streamOf("zinc panels"), ZINC_PANEL), METAL_PANEL_TILE_METERS);
  zincPanel.setValues({ roughness: 0.5, metalness: 0.2 });
  const paleChannelGlass = patterned(createChannelGlassTextures(streamOf("channel glass")), CHANNEL_GLASS_TILE_METERS);
  paleChannelGlass.setValues({ name: ROOM_SURFACE, roughness: 0.3, emissive: 0xffe2a8, emissiveIntensity: 0.4 });
  const sandPanel = patterned(createMetalPanelTextures(streamOf("sand panels"), SAND_PANEL), METAL_PANEL_TILE_METERS);
  sandPanel.setValues({ roughness: 0.85, bumpScale: 2 });
  const slatePanel = patterned(createMetalPanelTextures(streamOf("slate panels"), SLATE_PANEL), METAL_PANEL_TILE_METERS);
  slatePanel.setValues({ roughness: 0.6, metalness: 0.1 });
  const charcoalTile = patterned(createMetalPanelTextures(streamOf("charcoal tile"), CHARCOAL_TILE), METAL_PANEL_TILE_METERS);
  charcoalTile.setValues({ roughness: 0.75, metalness: 0 });
  const formedConcrete = patterned(createMetalPanelTextures(streamOf("formed concrete"), FORMED_CONCRETE), METAL_PANEL_TILE_METERS);
  formedConcrete.setValues({ roughness: 0.95, metalness: 0 });
  const panelOf = (name: string, spec: Parameters<typeof createMetalPanelTextures>[1], roughness: number): MeshStandardMaterial => {
    const material = patterned(createMetalPanelTextures(streamOf(name), spec), METAL_PANEL_TILE_METERS);
    material.setValues({ roughness });
    return material;
  };
  const limestonePanel = panelOf("limestone panels", LIMESTONE_PANEL, 0.9);
  const graniteSlab = panelOf("granite slabs", GRANITE_SLAB, 0.6);
  const tealPanel = panelOf("teal panels", TEAL_PANEL, 0.55);
  const bronzePanel = panelOf("bronze panels", BRONZE_PANEL, 0.5);
  const scoredBlock = panelOf("scored blocks", SCORED_BLOCK, 0.92);
  const rosePanel = panelOf("rose panels", ROSE_PANEL, 0.6);
  const redPanel = panelOf("red panels", RED_PANEL, 0.6);
  const slateRoof = panelOf("roof slates", SLATE_ROOF, 0.85);
  const greenShingle = panelOf("green shingles", GREEN_SHINGLE, 0.95);
  const woodShingle = panelOf("wood shingles", WOOD_SHINGLE, 0.95);
  const rubble = createRubbleTextures(streamOf("rubble stone"));
  const rubbleStone = new MeshStandardMaterial({ map: rubble.color, bumpMap: rubble.relief, bumpScale: 4, color: 0xdcc290, roughness: 0.95 });
  const patinaPanel = panelOf("patina panels", PATINA_PANEL, 0.65);
  const taupePanel = panelOf("taupe panels", TAUPE_PANEL, 0.6);
  const buffBrick = patterned(createMetalPanelTextures(streamOf("buff brick"), BUFF_BRICK), METAL_PANEL_TILE_METERS);
  buffBrick.setValues({ roughness: 0.9, metalness: 0 });
  return { perforatedSteel, sandPanel, slatePanel, charcoalTile, formedConcrete, limestonePanel, graniteSlab, tealPanel, bronzePanel, scoredBlock, rosePanel, redPanel, slateRoof, greenShingle, woodShingle, rubbleStone, patinaPanel, taupePanel, buffBrick, zincPanel, paleChannelGlass };
}

function ironspotMaterials(streamOf: RandomStreams): Readonly<Record<"ironspotBrick" | "studdedBrick", Material>> {
  const brick = (isStudded: boolean): MeshStandardMaterial => {
    const { color, relief } = createIronspotTextures(streamOf(isStudded ? "studded brick" : "ironspot brick"), { isStudded });
    for (const texture of [color, relief]) texture.repeat.setScalar(1 / IRONSPOT_TILE_METERS);
    return new MeshStandardMaterial({ map: color, bumpMap: relief, bumpScale: isStudded ? 4 : 1, roughness: 0.55, metalness: 0.12, side: DoubleSide });
  };
  return { ironspotBrick: brick(false), studdedBrick: brick(true) };
}

const wholeStone = (random: Random): MeshStandardMaterial => stoneMaterial(createWholeStoneTextures(random), { bumpScale: 0.8, tint: PALE_TINT, tileMeters: WHOLE_TILE_METERS });

const paleStone = (random: Random, tint: number): MeshStandardMaterial => stoneMaterial(createPaleStoneTextures(random), { bumpScale: 0.8, tint });

export function hallMaterials(streamOf: RandomStreams): Readonly<Record<HallMaterial, Material>> {
  return {
    smoothStone: paleStone(streamOf("smooth stone"), PALE_TINT),
    rusticated: stoneMaterial(createBandedStoneTextures(streamOf("banded stone")), { bumpScale: 3, tint: PALE_TINT }),
    sash: new MeshStandardMaterial({ color: 0x9d957c, roughness: 0.7 }),
    glass: createWindowGlass({ color: 0x18222a }),
    blind: new MeshStandardMaterial({ name: WINDOW_BLIND, color: 0xa8a493, roughness: 0.5 }),
    door: new MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.4 }),
    iron: new MeshStandardMaterial({ color: 0x17191b, roughness: 0.5, metalness: 0.4 }),
  };
}

function createNameWall(): Mesh {
  const { x, y, z, width } = NAME_WALL;
  const mesh = createLettering({ width, height: width / 4, color: "#77756c", lines: [
    { text: "SEAMANS CENTER", font: "500 128px Futura, 'Century Gothic', sans-serif", baseline: 130 },
    { text: "FOR THE ENGINEERING ARTS AND SCIENCES", font: "500 52px Futura, 'Century Gothic', sans-serif", baseline: 210 },
  ] });
  mesh.position.set(x, y, z);
  mesh.rotation.y = Math.PI / 2;
  return mesh;
}

function createChemistryName(): Mesh {
  const { width, height, level, out } = NAME_ON_DOOR;
  return createSign({ width, height, color: "#d9b23c", lines: [{ text: "CHEMISTRY", font: "700 150px Futura, 'Century Gothic', sans-serif", baseline: 180 }], matrix: placedIn(chemistryFront, chemistryFront.width / 2, level, out) });
}

function createTrackSign(): Mesh {
  const sign = createLettering({ width: 2.4, height: 0.6, color: "#f0c419", background: "#141414", lines: [
    { text: "HAWKEYE INDOOR", font: "900 96px Rockwell, 'Roboto Slab', serif", baseline: 112 },
    { text: "TRACK FACILITY", font: "900 96px Rockwell, 'Roboto Slab', serif", baseline: 222 },
  ] });
  sign.applyMatrix4(INDOOR_TRACK_SIGN);
  return sign;
}

function createHansenLetters(): Mesh {
  const letters = createLettering({ width: 16, height: 2, color: "#f4f4f2", lines: [{ text: "IOWA FOOTBALL", font: "900 122px Rockwell, 'Roboto Slab', serif", baseline: 108 }] });
  letters.applyMatrix4(HANSEN_LETTERS);
  return letters;
}

const MALL_SIGN = { width: 4.6, height: 2.3 } as const;

function createMallSign(matrix: Matrix4): Mesh {
  const mesh = createLettering({ ...MALL_SIGN, color: "#2350b4", lines: [
    { text: "OLD CAPITOL", font: "700 150px Rockwell, 'Roboto Slab', serif", baseline: 280, stretch: 2.4 },
    { text: "M   A   L   L", font: "700 92px Rockwell, 'Roboto Slab', serif", baseline: 450, stretch: 1.5 },
  ] });
  mesh.applyMatrix4(matrix);
  return mesh;
}

const OFFICE_FONT = "Georgia, 'Times New Roman', serif";

function createOfficeLettering(): readonly Mesh[] {
  const canopy = createLettering({ width: 5.4, height: 0.55, color: "#f4f2ee", lines: [{ text: "THE UNIVERSITY OF IOWA", font: `600 74px ${OFFICE_FONT}`, baseline: 78 }] });
  canopy.applyMatrix4(OFFICE_LETTERS.canopy);
  const width = OFFICE_DOOR_PANEL.to - OFFICE_DOOR_PANEL.from;
  const panel = createLettering({ width, height: 2.2, color: "#f2f2f2", background: "#17171a", lines: [
    { text: "University", font: "600 150px Helvetica, Arial, sans-serif", baseline: 1250 },
    { text: "Capitol Centre", font: "600 140px Helvetica, Arial, sans-serif", baseline: 1420 },
    { text: "IOWA", font: "900 230px Rockwell, 'Roboto Slab', serif", baseline: 2300 },
  ] });
  panel.applyMatrix4(OFFICE_LETTERS.doorPanel);
  const banners = [1, -1].map((side) => {
    const banner = createLettering({ width: 3.4, height: 1.1, color: "#17171a", background: "#e9b91f", lines: [{ text: "IOWA", font: "900 270px Rockwell, 'Roboto Slab', serif", baseline: 262 }] });
    const turned = new Matrix4().makeRotationY((side * Math.PI) / 2).multiply(new Matrix4().makeTranslation(0, 0, 0.01)).multiply(new Matrix4().makeRotationZ(Math.PI / 2));
    banner.applyMatrix4(turned.premultiply(OFFICE_LETTERS.banner));
    return banner;
  });
  return [canopy, panel, ...banners];
}
