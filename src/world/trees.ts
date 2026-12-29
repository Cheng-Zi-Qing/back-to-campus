import { alongWind, WIND_TOWARD } from "../atmosphere/prevailingWind";
import type { WindMove } from "../atmosphere/prevailingWind";
import { Color, DoubleSide, Euler, Group, InstancedMesh, LOD, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import type { BufferGeometry, Material } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { chooseSpecies, pick } from "../assets/trees/chooseSpecies";
import { createLeafTexture, LEAF_TEXTURE_SIZE, loadLeafPhotos } from "../assets/trees/leafTextures";
import type { LeafPhotos } from "../assets/trees/leafTextures";
import { createGrownWood, trunkShareAt } from "../assets/trees/grownWood";
import { varySprays } from "../assets/trees/livelySprays";
import { TREE_RECIPES } from "../assets/trees/recipes";
import type { TreeRecipe, TreeSpecies } from "../assets/trees/recipes";
import { DRAWN_LEAF_LIGHT, SEASON } from "../assets/materials/season";
import { loadSurface } from "../assets/materials/loadSurface";
import { createBuriedTrunk, createCrownGeometry, createWoodGeometry, crownEdges, TRUNK_FOOT } from "../assets/trees/treeGeometry";
import { createDrawnLeafTexture, inSmallerSprays } from "../look/drawnLeaves";
import type { Look } from "../look/look";
import { requirePresent } from "../invariant";
import { createSeededRandom, randomBetween } from "../random";
import type { Random, RandomStreams } from "../random";
import { shadeAsRealLeaves } from "./leafShading";
import { barkOfTree, createBarkMaterial, wearingBark } from "./barkOnTrees";
import type { TreeBark } from "./barkOnTrees";
import { createTreeFoot, standFeet } from "./treeFeet";
import { groupIntoChunks } from "./chunks";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";

type Tree = MapSummary["trees"][number];
export type LeafLight = Readonly<{ direction: Vector3; color: Color; wind: { value: number }; breeze: { value: number } }>;
type Planting = Readonly<{ look: Look; terrain: HeightGrid; streamOf: RandomStreams; leafLight: LeafLight }>;

export const CROWN_NAME = "crown";
const VARIANTS = 3;
const CHUNK_METERS = 120;
const MIDDLE_METERS = 110;
const FAR_METERS = 170;
const DISTANT_METERS = 420;
const DISTANT_FORM = { clumps: 16, spraysPerClump: 2, spraySize: 0.42 } as const;
const CONIFERS: readonly TreeSpecies[] = ["pine", "spruce"];
const kindOf = (species: TreeSpecies): "conifer" | "broadleaf" => (CONIFERS.includes(species) ? "conifer" : "broadleaf");
const GREENS_APART = { broadleaf: 1, conifer: 0.35 } as const;
const LIGHT_IN_LEAVES = { broadleaf: { through: 0.9, scattered: 0.52 }, conifer: { through: 0.3, scattered: 0.2 } } as const;
const FAR_SPRAY_SHARE = 0.22;
const FAR_SPRAY_GROWTH = 1.7;
const SIZES = 2;
const LARGE_CROWN_METERS = 4;
const CLUMPS_APART = 0.88;
const SPRIGS = { small: { more: 1.6, size: 0.7 }, large: { more: 2.6, size: 0.54 }, middle: { more: 0.9, size: 0.95 } } as const;
const MAX_LEAN = 0.035;
const ROOT_DEPTH = 0.1;
const FOOT_SPOTS = 12;
const CROWN_FEET = new Map((Object.keys(TREE_RECIPES) as TreeSpecies[]).map((species) => [species, crownEdges(createCrownGeometry(TREE_RECIPES[species], createSeededRandom(1))).foot]));
const LEAF_LIGHT_GLSL = /* glsl */ `
  #ifdef DRAWN
    diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 1.02)) * vec3(${DRAWN_LEAF_LIGHT[SEASON].join(", ")}) + vec3(0.03, 0.02, 0.01);
  #endif
  float backlit = pow(max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(uSunDirection, 0.0)).xyz)), 0.0), 5.0);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * (0.13 + 0.45 * backlit);
  #include <emissivemap_fragment>
`;
const FULLER_FAR_OFF = { real: 0.1, drawn: 0.16 } as const;
const leafCoverage = (look: Look): string => /* glsl */ `
  vec4 leafSample = texture2D(map, vMapUv);
  vec2 leafTexels = fwidth(vMapUv) * ${LEAF_TEXTURE_SIZE}.0;
  float leafMip = max(0.0, log2(max(leafTexels.x, leafTexels.y)));
  diffuseColor.rgb *= leafSample.rgb / max(leafSample.a, 0.06);
  diffuseColor.a = min(1.0, leafSample.a * (1.0 + leafMip * ${FULLER_FAR_OFF[look]}));
`;
const LEAVES_TOWARD = WIND_TOWARD;
const GUSTS_TOWARD = WIND_TOWARD;
export const TREE_MOVES: readonly WindMove[] = [{ what: "leaves leaning", toward: LEAVES_TOWARD }, { what: "gusts through the trees", toward: GUSTS_TOWARD }];

const SWAY_GLSL = /* glsl */ `
  #include <begin_vertex>
  vec3 rooted = instanceMatrix[3].xyz;
  float gust = sin(uWind * 0.7 - dot(rooted.xz, ${alongWind(GUSTS_TOWARD, 0.05831)})) * 0.5 + 0.5;
  float flutter = sin(uWind * 2.3 + rooted.x + position.x * 5.0 + position.y * 9.0) + 0.5 * sin(uWind * 4.1 + position.z * 11.0);
  transformed.xz += ${alongWind(LEAVES_TOWARD, 0.01389)} * position.y * (gust * 1.6 + flutter * 0.55) * (0.25 + 1.3 * uBreeze);
`;

export async function createTrees(trees: readonly Tree[], { look, terrain, streamOf, leafLight }: Planting): Promise<Group> {
  const [{ color, normal, rough }, photos] = await Promise.all([loadSurface("bark"), loadLeafPhotos()]);
  const bark = look === "drawn" ? new MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: rough }) : createBarkMaterial({ color, normal, rough });
  const planted = trees.map((tree) => plantTree(tree, terrain, streamOf));
  const assets = new Map(
    (Object.keys(TREE_RECIPES) as TreeSpecies[]).map((species) => [species, createAsset(species, { look, bark, leaves: createLeafMaterial(species, { look, leafLight, photos, random: streamOf(`leaves of ${species}`) }), random: streamOf(`shape of ${species}`), greens: streamOf(`greens of ${species}`) })]),
  );
  const distantForms = (["oak", "spruce"] as const).map((species) => ({
    isConifer: CONIFERS.includes(species),
    form: { ...requirePresent(assets.get(species), "distant tree asset").far, crown: distantCrown(species, { look, streamOf }) },
  }));
  const footShape = createTreeFoot();
  const group = new Group();
  for (const { x, z, items } of groupIntoChunks(planted, CHUNK_METERS, (tree) => tree)) {
    const [near, middle, far, distant] = [new Group(), new Group(), new Group(), new Group()];
    for (const [species, asset] of assets) {
      const members = items.filter((tree) => tree.species === species);
      asset.near.forEach((form, variant) => addAll(near, stand(members.filter((tree) => formNumber(tree, asset.near.length) === variant), form, { x, z })));
      addAll(middle, asset.middle === undefined ? [] : stand(members, asset.middle, { x, z }));
      addAll(far, stand(members, asset.far, { x, z }));
    }
    if (look !== "drawn") addAll(near, standFeet(items, { shape: footShape, bark }, { x, z }));
    for (const { isConifer, form } of distantForms) {
      addAll(distant, stand(items.filter(({ species }) => CONIFERS.includes(species) === isConifer), form, { x, z }).slice(1));
    }
    for (const mesh of [near, middle, far, distant].flatMap(({ children }) => children)) mesh.castShadow = true;
    const levels = new LOD();
    levels.position.set(x, 0, z);
    levels.addLevel(near, 0);
    if (middle.children.length > 0) levels.addLevel(middle, MIDDLE_METERS);
    group.add(levels.addLevel(far, FAR_METERS).addLevel(distant, DISTANT_METERS));
  }
  return group;
}

function distantCrown(species: TreeSpecies, { look, streamOf }: Pick<Planting, "look" | "streamOf">): BufferGeometry {
  const crown = createCrownGeometry({ ...TREE_RECIPES[species], ...DISTANT_FORM }, streamOf(`distant ${species}`));
  return look === "drawn" ? crown : varySprays(crown, { random: streamOf(`distant greens of ${species}`), share: GREENS_APART[kindOf(species)], spraysPerClump: DISTANT_FORM.spraysPerClump });
}

function addAll(group: Group, meshes: readonly InstancedMesh[]): void {
  for (const mesh of meshes) group.add(mesh);
}

type Planted = Readonly<{ x: number; z: number; species: TreeSpecies; variant: number; isLarge: boolean; matrix: Matrix4; foot: Matrix4; treeBark: TreeBark; color: Color }>;
const formNumber = ({ variant, isLarge }: Planted, forms: number): number => (isLarge && forms > VARIANTS ? variant + VARIANTS : variant);
type Form = Readonly<{ wood: BufferGeometry; crown: BufferGeometry; bark: Material; leaves: Material }>;
type Asset = Readonly<{ near: readonly Form[]; middle?: Form; far: Form }>;

function lowestAround({ x, z, reach }: Readonly<{ x: number; z: number; reach: number }>, terrain: HeightGrid): number {
  const rim = Array.from({ length: FOOT_SPOTS }, (_, spot) => {
    const angle = (spot / FOOT_SPOTS) * Math.PI * 2;
    return terrain.heightAt(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach);
  });
  return Math.min(terrain.heightAt(x, z), ...rim);
}

function crownFit({ height, crownBase }: Pick<Tree, "height" | "crownBase">, species: TreeSpecies): Readonly<{ stretch: number; lift: number }> {
  const foot = requirePresent(CROWN_FEET.get(species), "crown foot");
  if (crownBase === undefined) return { stretch: height, lift: 0 };
  const stretch = (height - crownBase) / (1 - foot);
  return { stretch, lift: height - stretch };
}

export function plantTree({ x, z, height, crownRadius, crownBase, species: observed }: Tree, terrain: HeightGrid, streamOf: RandomStreams): Planted {
  const random = streamOf(`tree ${x},${z}`);
  const species = chooseSpecies(observed, random);
  const turn = new Euler(randomBetween(random, -MAX_LEAN, MAX_LEAN), randomBetween(random, 0, Math.PI * 2), randomBetween(random, -MAX_LEAN, MAX_LEAN));
  const { stretch, lift } = crownFit({ height, crownBase }, species);
  const spread = new Vector3(crownRadius * randomBetween(random, 0.92, 1.08), stretch, crownRadius * randomBetween(random, 0.92, 1.08));
  const variant = Math.floor(random() * VARIANTS);
  const ground = lowestAround({ x, z, reach: Math.max(spread.x, spread.z) * TRUNK_FOOT }, terrain);
  const matrix = new Matrix4().compose(new Vector3(x, ground - ROOT_DEPTH + lift, z), new Quaternion().setFromEuler(turn), spread);
  const riseOfGround = (ROOT_DEPTH - lift) / stretch;
  const thick = ((spread.x + spread.z) / 2) * TRUNK_FOOT * trunkShareAt(riseOfGround, kindOf(species) === "conifer");
  return {
    x,
    z,
    species,
    variant,
    isLarge: crownRadius > LARGE_CROWN_METERS,
    matrix,
    foot: new Matrix4().compose(new Vector3(0, riseOfGround, 0).applyMatrix4(matrix), new Quaternion().setFromEuler(turn), new Vector3(thick, thick, thick)),
    treeBark: barkOfTree({ girth: Math.PI * (spread.x + spread.z) * TRUNK_FOOT, random: streamOf(`bark ${x},${z}`) }),
    color: new Color(pick(TREE_RECIPES[species].colors, random)).offsetHSL(randomBetween(random, -0.012, 0.012), 0, randomBetween(random, -0.035, 0.035)),
  };
}

type Growing = Readonly<{ look: Look; bark: Material; leaves: Material; random: Random; greens: Random }>;

function createAsset(species: TreeSpecies, { look, bark, leaves, random, greens }: Growing): Asset {
  const recipe: TreeRecipe = TREE_RECIPES[species];
  const crownOf = (shape: TreeRecipe): BufferGeometry => {
    const crown = createCrownGeometry(shape, random);
    return look === "drawn" ? crown : varySprays(crown, { random: greens, share: GREENS_APART[kindOf(species)], spraysPerClump: shape.spraysPerClump });
  };
  const formOf = (shape: TreeRecipe): Form => ({ wood: requirePresent(mergeGeometries([createWoodGeometry(shape, random), createBuriedTrunk()]), "rooted wood"), crown: crownOf(shape), bark, leaves });
  const isConifer = kindOf(species) === "conifer";
  const grownForm = (_: unknown, variant: number): Form => ({ wood: createGrownWood(recipe, { random, isConifer }), crown: crownOf(isConifer ? recipe : inSprigs(recipe, variant < VARIANTS ? SPRIGS.small : SPRIGS.large)), bark, leaves });
  const near = look === "drawn" ? Array.from({ length: VARIANTS }, () => formOf(inSmallerSprays(recipe))) : Array.from({ length: VARIANTS * SIZES }, grownForm);
  const far = formOf(simplified(recipe));
  return look === "drawn" ? { near, far } : { near, middle: formOf(isConifer ? recipe : inSprigs(recipe, SPRIGS.middle)), far };
}

const inSprigs = (recipe: TreeRecipe, { more, size }: Readonly<{ more: number; size: number }>): TreeRecipe => ({ ...recipe, clumpSize: recipe.clumpSize * CLUMPS_APART, spraysPerClump: Math.round(recipe.spraysPerClump * more), spraySize: recipe.spraySize * size });

const simplified = (recipe: TreeRecipe): TreeRecipe => ({
  ...recipe,
  spraysPerClump: Math.ceil(recipe.spraysPerClump * FAR_SPRAY_SHARE),
  spraySize: recipe.spraySize * FAR_SPRAY_GROWTH,
});

function stand(trees: readonly Planted[], { wood, crown, bark, leaves }: Form, center: Readonly<{ x: number; z: number }>): InstancedMesh[] {
  if (trees.length === 0) return [];
  const [trunks, crowns] = [new InstancedMesh(wearingBark(wood, trees.map(({ treeBark }) => treeBark)), bark, trees.length), new InstancedMesh(crown, leaves, trees.length)];
  const recenter = new Matrix4().makeTranslation(-center.x, 0, -center.z);
  trees.forEach(({ matrix, color }, index) => {
    const placed = recenter.clone().multiply(matrix);
    trunks.setMatrixAt(index, placed);
    crowns.setMatrixAt(index, placed);
    crowns.setColorAt(index, color);
  });
  crowns.name = CROWN_NAME;
  for (const mesh of [trunks, crowns]) mesh.receiveShadow = true;
  return [trunks, crowns];
}

function createLeafMaterial(species: TreeSpecies, { look, leafLight, photos, random }: Readonly<{ look: Look; leafLight: LeafLight; photos: LeafPhotos; random: Random }>): MeshStandardMaterial {
  const map = look === "drawn" ? createDrawnLeafTexture(TREE_RECIPES[species].leaf, random) : createLeafTexture(TREE_RECIPES[species].leaf, photos, random);
  const material = new MeshStandardMaterial({ map, alphaTest: 0.4, side: DoubleSide, roughness: 0.85, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSunDirection: { value: leafLight.direction }, uSunColor: { value: leafLight.color }, uWind: leafLight.wind, uBreeze: leafLight.breeze });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWind;\nuniform float uBreeze;").replace("#include <begin_vertex>", SWAY_GLSL);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSunDirection;\nuniform vec3 uSunColor;")
      .replace("#include <map_fragment>", leafCoverage(look))
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", look === "drawn" ? LEAF_LIGHT_GLSL : "#include <emissivemap_fragment>");
    if (look !== "drawn") shadeAsRealLeaves(shader, LIGHT_IN_LEAVES[kindOf(species)]);
  };
  material.customProgramCacheKey = () => `leaves, ${look}, ${kindOf(species)}`;
  return material;
}
