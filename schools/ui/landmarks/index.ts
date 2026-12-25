import { CanvasTexture, Color, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import type { BufferGeometry, Material } from "three";
import { ASHLAR_TILE_METERS, createAshlarTextures, createBandedStoneTextures, createGlassBlockTextures, createPaleStoneTextures, createPlankTextures, createShingleTextures, createWholeStoneTextures, GLASS_BLOCK_TILE_METERS, PLANK_TILE_METERS, SHINGLE_TILE_METERS, SMOOTH_TILE_METERS, WHOLE_TILE_METERS, createIronspotTextures, IRONSPOT_TILE_METERS, createRibbedPanelTextures, RIBBED_PANEL_TILE_METERS, CHANNEL_GLASS_TILE_METERS, createChannelGlassTextures, createMetalPanelTextures, METAL_PANEL_TILE_METERS, PERFORATED_STEEL, BUFF_BRICK, TAUPE_BRICK, RED_SANDSTONE, CHARCOAL_TILE, FORMED_CONCRETE, GRANITE_SLAB, CAST_PANEL, LIMESTONE_PANEL, TAUPE_PANEL, TEAL_PANEL, BRONZE_PANEL, SCORED_BLOCK, ROSE_PANEL, RED_PANEL, SLATE_ROOF, GREEN_SHINGLE, WOOD_SHINGLE, PATINA_PANEL, SAND_PANEL, SLATE_PANEL, COPPER_SHEET, COURSED_LIMESTONE, MIRROR_SHEET, STEEL_SHEET, ZINC_PANEL } from "../../../src/architecture/stoneTextures";
import type { SurfaceTextures } from "../../../src/architecture/stoneTextures";
import { createWindowGlass } from "../../../src/architecture/windowGlass";
import { ROOM_SURFACE, WINDOW_BLIND } from "../../../src/architecture/windowLights";
import { mottleBrick, weatherStone } from "../../../src/architecture/weathering";
import { requirePresent } from "../../../src/invariant";
import type { Random, RandomStreams } from "../../../src/random";
import type { HeightGrid } from "../../../src/world/heightGrid";
import type { Building } from "../../../src/world/mapPackage";
import { createOldCapitol } from "./oldCapitolMesh";
import type { Entrance, HallMaterial } from "./hallEntrances";
import { buildHallRoofs, HALL_ROOFS, JESSUP_ID, JESSUP_RING, MACBRIDE_ID, MACLEAN_ID, SCHAEFFER_ID } from "./hallRoofs";
import { buildPentacrestHall, EAST_HALL, WEST_HALL } from "./pentacrestHall";
import type { HallStyle, Portico } from "./pentacrestHall";
import { buildWestTerrace, terracePlants, westTerraceDecks, westTerraceWalls } from "./westTerrace";
import type { TerraceMaterial } from "./westTerrace";
import { buildSeamansCenter, seamansWalls } from "./seamansCenter";
import { facadeMaterials } from "../../../src/architecture/facadeMaterials";
import { NAME_WALL } from "./seamansAnnex";
import { buildCapitolCenter, CAPITOL_CENTER_ID, capitolCenterWalls, MALL_SIGNS } from "./capitolCenter";
import { buildStanleyLobby, stanleyDecks, STANLEY_HALL_ID, stanleyPlants, stanleyWalls } from "./stanleyHall";
import { OFFICE_DOOR_PANEL, OFFICE_LETTERS } from "./capitolOfficeFront";
import { buildCarver, CARVER_ID, carverWalls } from "./carver";
import { buildCourthouse, COURTHOUSE_ID, courthouseDecks, courthouseWalls } from "./courthouse";
import { ENTRANCE_DOORS, SEAMANS_CENTER_ID } from "./entranceDoors";
import { buildGraduateCollege, GRADUATE_COLLEGE_ID, GRADUATE_COLLEGE_MOTTO, graduateCollegeDecks, graduateCollegeWalls } from "./graduateCollege";
import { buildChildrensHospital, CHILDRENS_HOSPITAL_ID, childrensHospitalWalls } from "./childrensHospital";
import { buildHancher, HANCHER_ID, hancherWalls } from "./hancher";
import { buildHawkinsKerb, hawkinsKerbWalls } from "./hawkinsKerb";
import { buildIatl } from "./iatl";
import { IATL_ID, iatlWalls } from "./iatlPlan";
import { kerbWalls } from "./iatlStreet";
import { rienowBrick, rienowPlants } from "./rienowYard";
import { tiledMaterial } from "../../../src/assets/materials/tiledMaterial";
import { createBrickPaving } from "../../../src/world/brickPaving";
import { buildWendellJohnson, WENDELL_JOHNSON_ID, wendellJohnsonDecks, wendellJohnsonLetters, wendellJohnsonWalls } from "./wendellJohnson";
import { wendellJohnsonPlants } from "./wendellJohnsonYard";
import { buildSlater, SLATER_ID, slaterBrick, slaterDecks, slaterPlants, slaterWalls } from "./slater";
import { buildRienow, RIENOW_ID, rienowDecks, rienowWalls } from "./rienow";
import { buildParklawn, PARKLAWN_ID, parklawnPlants, parklawnWalls } from "./parklawn";
import { buildUniversityServices, UNIVERSITY_SERVICES_ID, universityServicesPlants, universityServicesWalls } from "./universityServices";
import { buildCambus, CAMBUS_ID, cambusWalls } from "./cambus";
import { buildHillcrest } from "./hillcrest";
import { HILLCREST_ID, hillcrestWalls } from "./hillcrestPlan";
import { hillcrestBrick, hillcrestLetters, hillcrestPlants } from "./hillcrestSign";
import { hillcrestDecks, hillcrestStairWalls, HILLCREST_STEPS } from "./hillcrestStairs";
import { buildMayflower } from "./mayflower";
import { MAYFLOWER_ID, mayflowerWalls } from "./mayflowerPlan";
import { BIOLOGY_EAST_ID, biologyEastWalls, buildBiologyEast } from "./biologyEast";
import { BIOLOGY_SKYWALK_ID, biologySkywalkWalls, buildBiologySkywalk } from "./biologySkywalk";
import { BIOLOGY_BUILDING_ID, biologyBuildingPlants, biologyBuildingWalls, buildBiologyBuilding } from "./biologyBuilding";
import { buildVanAllen, VAN_ALLEN_ID, VAN_ALLEN_LETTERS, vanAllenPlants, vanAllenWalls } from "./vanAllen";
import { buildHansen, HANSEN_ID, HANSEN_LETTERS, hansenPlants, hansenWalls } from "./hansen";
import { buildHardin, HARDIN_ID, hardinWalls } from "./hardin";
import { buildIndoorTrack, INDOOR_TRACK_ID, INDOOR_TRACK_SIGN, indoorTrackWalls } from "./indoorTrack";
import { createLettering, createSign } from "../../../src/architecture/lettering";
import { placedIn } from "../../../src/architecture/parts";
import { createKinnickField, FIELD } from "./kinnickField";
import { buildKinnick, KINNICK_IDS, KINNICK_SIGNS, kinnickWalls } from "./kinnick";
import { LIBRARY_STEPS, libraryPlazaDecks, libraryPlazaWalls } from "./libraryPlazaSteps";
import { buildLibraryPlaza, buildMainLibrary, MAIN_LIBRARY_ID, mainLibraryWalls } from "./mainLibrary";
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
import { buildPappajohn, PAPPAJOHN_ID, pappajohnDecks, pappajohnPlants, pappajohnWalls } from "./pappajohn";
import { buildWallDoors } from "../../../src/architecture/wallDoors";
import { createParts } from "../../../src/architecture/partMeshes";
import type { Piece } from "../../../src/world/growth";
import { FOOTBRIDGE_AREA, buildFootbridge, footbridgeDecks, footbridgePlants, footbridgeWalls } from "./footbridge";
import { unionTerraceDecks } from "./memorialUnionTerrace";
import { UNION_WALKWAY_STEPS, unionWalkwayDecks } from "./memorialUnionWalkway";
import type { SchoolLandmarks } from "../../../src/app/schoolLandmarks";
import { loadSurface } from "../../../src/assets/materials/loadSurface";
import type { Surface } from "../../../src/assets/materials/loadSurface";
import type { Deck } from "../../../src/world/bridges";
import { middleOf } from "../../../src/world/rings";
import type { Ring } from "../../../src/world/rings";

const OLD_CAPITOL_ID = 102239320;
const TRACK_SCREEN_COLOR = 0xb4873c;
const LANDMARKS_WITH_OWN_ROOF: ReadonlySet<number> = new Set([CHILDRENS_HOSPITAL_ID, WENDELL_JOHNSON_ID, SLATER_ID, RIENOW_ID, UNIVERSITY_SERVICES_ID, PARKLAWN_ID, CAMBUS_ID, HILLCREST_ID, IATL_ID, MAYFLOWER_ID, VAN_ALLEN_ID, BIOLOGY_BUILDING_ID, BIOLOGY_EAST_ID, BIOLOGY_SKYWALK_ID, OLD_CAPITOL_ID, ...HALL_ROOFS.keys(), SEAMANS_CENTER_ID, CAPITOL_CENTER_ID, HANCHER_ID, INDOOR_TRACK_ID, HANSEN_ID, HARDIN_ID, GRADUATE_COLLEGE_ID, PAPPAJOHN_ID, CARVER_ID, COURTHOUSE_ID, MEMORIAL_UNION_ID, MAIN_LIBRARY_ID, STANLEY_MUSEUM_ID, CHEMISTRY_ID, HALSEY_ID, VOXMAN_ID, VISUAL_ARTS_ID, PHARMACY_ID, PSYCHOLOGY_ID, BIOMEDICAL_ID, CARVER_RESEARCH_ID, MEDICAL_EDUCATION_ID, ARCADE_ID, COPPER_BRIDGE_ID, ...ECKSTEIN_IDS, ...MEDICINE_ADMINISTRATION_IDS, OLD_MEDICAL_EDUCATION_ID, OBERMANN_ID, CURRIER_ID, BEDELL_ID, DANFORTH_ID, HYDRAULICS_ID, PRESIDENTS_RESIDENCE_ID, BECKWITH_ID, ...KINNICK_IDS]);
const OLD_CAPITOL_CENTER = { x: -0.35, z: 0.08 } as const;

type Hall = Readonly<{ outline?: Ring; style: HallStyle; portico: Portico | null; bumpWestEdge: number; entrances: readonly Entrance[] }>;
const westDoors = (hasGrille: boolean): readonly Entrance[] => [{ side: "east", bays: [3, 11], kind: "framed", hasGrille }, { side: "west", bays: [7], kind: "arched", hasGrille: false }];
const END_DOORS: readonly Entrance[] = [{ side: "north", bays: [4], kind: "atGrade", hasGrille: false }, { side: "south", bays: [4], kind: "atGrade", hasGrille: false }];
const BOARD_CONCRETE_TINT = 0xa3a5a6;
const CAST_STONE_TINT = 0xf0e6d6;
const NO_BUMP = Number.POSITIVE_INFINITY;
const HALLS: ReadonlyMap<number, Hall> = new Map<number, Hall>([
  [MACLEAN_ID, { style: WEST_HALL, portico: null, bumpWestEdge: NO_BUMP, entrances: westDoors(false) }],
  [JESSUP_ID, { outline: JESSUP_RING, style: WEST_HALL, portico: null, bumpWestEdge: NO_BUMP, entrances: westDoors(true) }],
  [MACBRIDE_ID, { style: EAST_HALL, portico: { x: 50.2, z: -66.2, width: 11.2, depth: 4.4 }, bumpWestEdge: 50.6, entrances: END_DOORS }],
  [SCHAEFFER_ID, { style: EAST_HALL, portico: { x: 48.1, z: 65.6, width: 11.2, depth: 4.4 }, bumpWestEdge: 48.3, entrances: END_DOORS }],
]);

const WEST_STEPS: Deck = { points: [{ x: -16.9, y: -0.62, z: 0.08 }, { x: -14, y: 1.9, z: 0.08 }], width: 10.8, kind: "path" };
const landmarkDecks: readonly Deck[] = [...libraryPlazaDecks, ...hillcrestDecks, ...wendellJohnsonDecks, ...slaterDecks, ...rienowDecks, ...westTerraceDecks(), WEST_STEPS, ...stanleyDecks, ...courthouseDecks, ...graduateCollegeDecks, ...pappajohnDecks, ...memorialUnionDecks, ...footbridgeDecks, ...unionWalkwayDecks, ...unionTerraceDecks, ...stanleyMuseumDecks, ...halseyDecks, ...psychologyDecks, ...beckwithDecks];
const landmarkWalls: readonly Ring[] = [...childrensHospitalWalls, ...hawkinsKerbWalls, ...libraryPlazaWalls, ...wendellJohnsonWalls, ...slaterWalls, ...rienowWalls, ...universityServicesWalls, ...parklawnWalls, ...cambusWalls, ...hillcrestWalls, ...hillcrestStairWalls, ...iatlWalls, ...kerbWalls, ...footbridgeWalls, ...westTerraceWalls(), ...seamansWalls, ...capitolCenterWalls, ...stanleyWalls, ...hancherWalls, ...indoorTrackWalls, ...hansenWalls, ...vanAllenWalls, ...biologyEastWalls, ...biologyBuildingWalls, ...biologySkywalkWalls, ...hardinWalls, ...graduateCollegeWalls, ...pappajohnWalls, ...carverWalls, ...courthouseWalls, ...memorialUnionWalls, ...mainLibraryWalls, ...stanleyMuseumWalls, ...chemistryWalls, ...halseyWalls, ...voxmanWalls, ...visualArtsWalls, ...pharmacyWalls, ...psychologyWalls, ...biomedicalWalls, ...carverResearchWalls, ...medicalEducationWalls, ...medicalWalkWalls, ...ecksteinWalls, ...medicineAdministrationWalls, ...oldMedicalEducationWalls, ...obermannWalls, ...currierWalls, ...mayflowerWalls, ...bedellWalls, ...danforthWalls, ...beckwithWalls, ...presidentsResidenceWalls, ...hydraulicsWalls, ...medicalLaboratoriesWalls, ...kinnickWalls];
const LANDMARKS_WITH_OWN_WALLS: ReadonlySet<number> = new Set([CHILDRENS_HOSPITAL_ID, WENDELL_JOHNSON_ID, SLATER_ID, RIENOW_ID, UNIVERSITY_SERVICES_ID, PARKLAWN_ID, CAMBUS_ID, HILLCREST_ID, IATL_ID, SEAMANS_CENTER_ID, CAPITOL_CENTER_ID, HANCHER_ID, INDOOR_TRACK_ID, HANSEN_ID, HARDIN_ID, GRADUATE_COLLEGE_ID, PAPPAJOHN_ID, CARVER_ID, COURTHOUSE_ID, MEMORIAL_UNION_ID, MAIN_LIBRARY_ID, STANLEY_MUSEUM_ID, CHEMISTRY_ID, HALSEY_ID, VOXMAN_ID, VISUAL_ARTS_ID, PHARMACY_ID, PSYCHOLOGY_ID, BIOMEDICAL_ID, CARVER_RESEARCH_ID, MEDICAL_EDUCATION_ID, ARCADE_ID, COPPER_BRIDGE_ID, ...ECKSTEIN_IDS, ...MEDICINE_ADMINISTRATION_IDS, OLD_MEDICAL_EDUCATION_ID, OBERMANN_ID, CURRIER_ID, BEDELL_ID, DANFORTH_ID, HYDRAULICS_ID, PRESIDENTS_RESIDENCE_ID, BECKWITH_ID, ...KINNICK_IDS]);
const landmarkPlants = [...hillcrestPlants, ...wendellJohnsonPlants, ...slaterPlants, ...rienowPlants, ...parklawnPlants, ...universityServicesPlants, ...pappajohnPlants, ...footbridgePlants, ...terracePlants, ...stanleyPlants, ...stanleyMuseumPlants, ...medicalLaboratoriesPlants, ...danforthPlants, ...hansenPlants, ...vanAllenPlants, ...biologyBuildingPlants, ...presidentsResidencePlants];

const ON_THE_FIELD = { x: FIELD.center.x, z: FIELD.center.z + FIELD.long * 0.36, heading: 0, pitch: 0.04 } as const;
export const landmarks: SchoolLandmarks = { create: createLandmarks, decks: landmarkDecks, walls: landmarkWalls, plants: landmarkPlants, ownedAreas: [FOOTBRIDGE_AREA, UNION_WALKWAY_STEPS, HILLCREST_STEPS, LIBRARY_STEPS], withOwnRoof: LANDMARKS_WITH_OWN_ROOF, withOwnWalls: LANDMARKS_WITH_OWN_WALLS, start: ON_THE_FIELD };

async function createLandmarks(buildings: readonly Building[], terrain: HeightGrid, streamOf: RandomStreams): Promise<readonly Piece[]> {
  const pieceAt = (id: number, build: Piece["build"]): Piece[] => buildings.filter((building) => building.id === id).map((building) => ({ ...middleOf(building.ring), build }));
  const materials = hallMaterials(streamOf);
  const [paving, brick] = (await Promise.all([loadSurface("sidewalk"), loadSurface("mallBrick")])).map(tiledMaterial) as [MeshStandardMaterial, MeshStandardMaterial];
  const halls = buildings.flatMap((building) => {
    const hall = HALLS.get(building.id);
    return hall === undefined ? [] : pieceAt(building.id, () => [createHall({ building, hall, terrain, materials })]);
  });
  const capitol = pieceAt(OLD_CAPITOL_ID, () => {
    const oldCapitol = createOldCapitol(streamOf("Old Capitol"));
    oldCapitol.position.set(OLD_CAPITOL_CENTER.x, 0, OLD_CAPITOL_CENTER.z);
    return [oldCapitol, createWestTerrace({ ...materials, paving, wholeStone: wholeStone(streamOf("whole stone")) })];
  });
  const facade = facadeMaterials({ ...materials, brick, salmonBrick: mottleBrick(brightened(brick, SALMON_BRICK_GAIN)), brownBrick: tinted(brick, 0xa9b0ae), umberBrick: tinted(brick, 0xc9ede6), boardConcrete: tinted(paving, BOARD_CONCRETE_TINT), castStone: tinted(paving, CAST_STONE_TINT), agedStone: paleStone(streamOf("aged stone"), 0xcfc4b0), buffStone: stoneMaterial(createAshlarTextures(streamOf("buff stone")), { bumpScale: 3, tint: 0xe6cda6, tileMeters: ASHLAR_TILE_METERS }), ...curvedBandMaterials(streamOf), ...ironspotMaterials(streamOf), ...panelMaterials(streamOf), terracottaPanel: stoneMaterial(createRibbedPanelTextures(streamOf("ribbed panel")), { bumpScale: 2, tint: 0xffffff, tileMeters: RIBBED_PANEL_TILE_METERS }) });
  const hallRoofs = [...HALL_ROOFS.keys()].flatMap((id) => pieceAt(id, () => [createParts(buildHallRoofs(id), facade)]));
  return [
    ...halls,
    ...hallRoofs,
    ...capitol,
    ...[...ENTRANCE_DOORS].flatMap(([id, doors]) => pieceAt(id, () => [createParts(buildWallDoors(doors), facade)])),
    ...pieceAt(SEAMANS_CENTER_ID, () => [createParts(buildSeamansCenter(terrain.heightAt), facade), createNameWall()]),
    ...pieceAt(HANCHER_ID, () => [createParts(buildHancher(), facade)]),
    ...pieceAt(CHILDRENS_HOSPITAL_ID, () => [createParts(buildChildrensHospital(), facade), createParts(buildHawkinsKerb(), facade)]),
    ...pieceAt(INDOOR_TRACK_ID, () => [createParts(buildIndoorTrack(), { ...facade, goldPanel: new MeshStandardMaterial({ color: TRACK_SCREEN_COLOR, roughness: 0.6 }) }), createTrackSign()]),
    ...pieceAt(COURTHOUSE_ID, () => [createParts(buildCourthouse(), facade)]),
    ...pieceAt(KINNICK_IDS[0], () => [createParts(buildKinnick(), facade), ...KINNICK_SIGNS.map(createSign), createKinnickField(streamOf("football field"))]),
    ...pieceAt(HARDIN_ID, () => [createParts(buildHardin(), facade)]),
    ...pieceAt(GRADUATE_COLLEGE_ID, () => [createParts(buildGraduateCollege(), facade), createSign(GRADUATE_COLLEGE_MOTTO)]),
    ...pieceAt(PAPPAJOHN_ID, () => [createParts(buildPappajohn(), facade)]),
    ...pieceAt(MEMORIAL_UNION_ID, () => [createParts(buildMemorialUnion(), facade), createSign(MEMORIAL_UNION_LETTERS)]),
    { ...middleOf(FOOTBRIDGE_AREA), build: () => [createParts(buildFootbridge(), facade)] },
    ...pieceAt(MAIN_LIBRARY_ID, () => [createParts(buildMainLibrary(), facade), createParts(buildLibraryPlaza(), facade)]),
    ...pieceAt(STANLEY_MUSEUM_ID, () => [createParts(buildStanleyMuseum(), facade), createSign(STANLEY_MUSEUM_LETTERS)]),
    ...pieceAt(HALSEY_ID, () => [createParts(buildHalsey(), facade), createSign(HALSEY_LETTERS)]),
    ...pieceAt(VOXMAN_ID, () => [createParts(buildVoxman(), facade)]),
    ...pieceAt(MEDICINE_ADMINISTRATION_IDS[0], () => [...buildMedicineAdministration().map((parts) => createParts(parts, facade)), ...MEDICINE_ADMINISTRATION_LETTERS.map(createSign)]),
    ...pieceAt(OLD_MEDICAL_EDUCATION_ID, () => [createParts(buildOldMedicalEducation(), facade)]),
    ...pieceAt(IATL_ID, () => buildIatl().map((parts) => createParts(parts, facade))),
    ...pieceAt(UNIVERSITY_SERVICES_ID, () => [createParts(buildUniversityServices(), facade)]),
    ...pieceAt(WENDELL_JOHNSON_ID, () => [createParts(buildWendellJohnson(), facade), ...wendellJohnsonLetters.map(createSign)]),
    ...pieceAt(SLATER_ID, () => [...buildSlater().map((parts) => createParts(parts, facade)), createBrickPaving(slaterBrick, terrain, brick)]),
    ...pieceAt(RIENOW_ID, () => [createParts(buildRienow(), facade), createBrickPaving(rienowBrick, terrain, brick)]),
    ...pieceAt(PARKLAWN_ID, () => [createParts(buildParklawn(), facade)]),
    ...pieceAt(CAMBUS_ID, () => [createParts(buildCambus(), facade)]),
    ...pieceAt(HILLCREST_ID, () => [...buildHillcrest().map((parts) => createParts(parts, facade)), createBrickPaving(hillcrestBrick, terrain, brick), ...hillcrestLetters().map(createSign)]),
    ...pieceAt(MAYFLOWER_ID, () => [createParts(buildMayflower(), facade)]),
    ...pieceAt(CURRIER_ID, () => [...buildCurrier().map((parts) => createParts(parts, facade))]),
    ...pieceAt(MEDICAL_LABORATORIES_ID, () => [createParts(buildMedicalLaboratoriesGate(), facade), createSign(MEDICAL_LABORATORIES_LETTERS)]),
    ...pieceAt(TROWBRIDGE_ID, () => [createParts(buildTrowbridgeFront(), facade), ...TROWBRIDGE_LETTERS.map(createSign)]),
    ...pieceAt(DANFORTH_ID, () => [createParts(buildDanforthChapel(), facade)]),
    ...pieceAt(HYDRAULICS_ID, () => [createParts(buildHydraulicsLaboratory(), facade)]),
    ...pieceAt(PRESIDENTS_RESIDENCE_ID, () => [createParts(buildPresidentsResidence(), facade)]),
    ...pieceAt(BECKWITH_ID, () => [createParts(buildBeckwithBoathouse(), facade)]),
    ...pieceAt(GENERAL_HOSPITAL_ID, () => [createParts(buildBoydTower(), facade)]),
    ...pieceAt(BEDELL_ID, () => [...buildBedell().map((parts) => createParts(parts, facade))]),
    ...pieceAt(OBERMANN_ID, () => [createParts(buildObermann(), facade)]),
    ...pieceAt(ECKSTEIN_IDS[0], () => [createParts(buildEckstein(), facade), ...ECKSTEIN_LETTERS.map(createSign)]),
    ...pieceAt(MEDICAL_EDUCATION_ID, () => [createParts(buildMedicalEducation(), facade), ...buildMedicalWalks().map((parts) => createParts(parts, facade)), ...MEDICAL_EDUCATION_LETTERS.map(createSign)]),
    ...pieceAt(CARVER_RESEARCH_ID, () => [createParts(buildCarverResearch(), facade), ...CARVER_RESEARCH_LETTERS.map(createSign)]),
    ...pieceAt(BIOMEDICAL_ID, () => [createParts(buildBiomedicalDiscovery(), facade), ...BIOMEDICAL_LETTERS.map(createSign)]),
    ...pieceAt(PSYCHOLOGY_ID, () => [createParts(buildPsychology(), facade)]),
    ...pieceAt(PHARMACY_ID, () => [createParts(buildPharmacy(), facade)]),
    ...pieceAt(VISUAL_ARTS_ID, () => [createParts(buildVisualArts(), facade)]),
    ...pieceAt(CHEMISTRY_ID, () => [createParts(buildChemistry(), facade), createChemistryName()]),
    ...pieceAt(CARVER_ID, () => [createParts(buildCarver(), facade)]),
    ...pieceAt(BIOLOGY_SKYWALK_ID, () => [createParts(buildBiologySkywalk(), facade)]),
    ...pieceAt(BIOLOGY_BUILDING_ID, () => [createParts(buildBiologyBuilding(), facade)]),
    ...pieceAt(BIOLOGY_EAST_ID, () => [createParts(buildBiologyEast(), facade)]),
    ...pieceAt(VAN_ALLEN_ID, () => [createParts(buildVanAllen(), facade), ...VAN_ALLEN_LETTERS.map(createSign)]),
    ...pieceAt(HANSEN_ID, () => [createParts(buildHansen(), facade), createHansenLetters()]),
    ...pieceAt(STANLEY_HALL_ID, () => [createParts(buildStanleyLobby(), facade)]),
    ...pieceAt(CAPITOL_CENTER_ID, () => [createParts(buildCapitolCenter(terrain.heightAt), facade), ...MALL_SIGNS.map(createMallSign), ...createOfficeLettering()]),
  ];
}

const SALMON_BRICK_GAIN = [1.45, 1.15, 0.96] as const;

function brightened(material: MeshStandardMaterial, [red, green, blue]: readonly [number, number, number]): MeshStandardMaterial {
  const copy = material.clone();
  copy.color.setRGB(copy.color.r * red, copy.color.g * green, copy.color.b * blue);
  return copy;
}

function tinted(material: MeshStandardMaterial, tint: number): MeshStandardMaterial {
  const copy = material.clone();
  copy.color.multiply(new Color(tint));
  return copy;
}

const createWestTerrace = (materials: Readonly<Record<TerraceMaterial, Material>>): Group => createParts(buildWestTerrace(), materials);

type HallScene = Readonly<{ building: Building; hall: Hall; terrain: HeightGrid; materials: Readonly<Record<HallMaterial, Material>> }>;

function createHall({ building, hall, terrain, materials }: HallScene): Group {
  const ring = (hall.outline ?? building.ring).filter(([x, z]) => !isPorchBump(hall, x, z));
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

function panelMaterials(streamOf: RandomStreams): Readonly<Record<"coursedLimestone" | "steelSheet" | "mirrorSteel" | "copperSheet" | "perforatedSteel" | "sandPanel" | "slatePanel" | "charcoalTile" | "formedConcrete" | "limestonePanel" | "graniteSlab" | "tealPanel" | "bronzePanel" | "scoredBlock" | "rosePanel" | "redPanel" | "slateRoof" | "greenShingle" | "woodShingle" | "rubbleStone" | "patinaPanel" | "taupePanel" | "buffBrick" | "taupeBrick" | "redSandstone" | "zincPanel" | "paleChannelGlass" | "castPanel", Material>> {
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
  const coursedLimestone = panelOf("coursed limestone", COURSED_LIMESTONE, 0.95);
  const copperSheet = panelOf("copper sheets", COPPER_SHEET, 0.7);
  const mirrorSteel = panelOf("mirror steel", MIRROR_SHEET, 0.12);
  mirrorSteel.setValues({ metalness: 0.92, bumpScale: 1.5 });
  const steelTextures = createMetalPanelTextures(streamOf("steel sheets"), STEEL_SHEET);
  for (const texture of [steelTextures.color, steelTextures.relief]) texture.rotation = Math.PI / 2;
  const steelSheet = patterned(steelTextures, METAL_PANEL_TILE_METERS);
  steelSheet.setValues({ color: STEEL_TINT, roughness: 0.42, metalness: 0.45 });
  const castPanel = panelOf("cast stone panels", CAST_PANEL, 0.9);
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
  const taupeBrick = panelOf("taupe brick", TAUPE_BRICK, 0.9);
  const redSandstone = panelOf("red sandstone", RED_SANDSTONE, 0.9);
  const buffBrick = patterned(createMetalPanelTextures(streamOf("buff brick"), BUFF_BRICK), METAL_PANEL_TILE_METERS);
  buffBrick.setValues({ roughness: 0.9, metalness: 0 });
  return { coursedLimestone, steelSheet, mirrorSteel, copperSheet, perforatedSteel, sandPanel, slatePanel, charcoalTile, formedConcrete, limestonePanel, graniteSlab, tealPanel, bronzePanel, scoredBlock, rosePanel, redPanel, slateRoof, greenShingle, woodShingle, rubbleStone, patinaPanel, taupePanel, buffBrick, taupeBrick, redSandstone, zincPanel, paleChannelGlass, castPanel };
}

const STEEL_TINT = 0xf7f3ec;
const IRONSPOT_TINT = 0xeee6d8;

function ironspotMaterials(streamOf: RandomStreams): Readonly<Record<"ironspotBrick" | "studdedBrick", Material>> {
  const brick = (isStudded: boolean): MeshStandardMaterial => {
    const { color, relief } = createIronspotTextures(streamOf(isStudded ? "studded brick" : "ironspot brick"), { isStudded });
    for (const texture of [color, relief]) texture.repeat.setScalar(1 / IRONSPOT_TILE_METERS);
    return new MeshStandardMaterial({ color: IRONSPOT_TINT, map: color, bumpMap: relief, bumpScale: isStudded ? 4 : 1, roughness: 0.55, metalness: 0.12, side: DoubleSide });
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
