import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from "three";
import type { Material } from "three";
import type { Surface } from "../assets/materials/loadSurface";
import { quadsGeometry } from "../architecture/parts";
import { withSunkenLips } from "./bridgeBanks";
import { deckFrame, sweep } from "./bridgeFrame";
import type { DeckFrame, Quad } from "./bridgeFrame";
import { guardsOf } from "./bridgeGuards";
import { DECK_DEPTH, supportsOf } from "./bridgeSupports";
import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";
import type { HeightGrid } from "./heightGrid";
import { planBridgeMarkings } from "./streets/planMarkings";
import type { Stripe } from "./streets/planMarkings";
import { PAINT } from "./streets/createStreets";
import { stationsAlong, subdivide } from "./streets/ribbon";
import { concreteMaterial, paintMaterial } from "./streets/streetMaterials";

const TOP_LIFT = 0.02;
const PAINT_LIFT = 0.035;
const CAST = { tone: 0.86, tint: [0.98, 1, 0.98], veins: 0.35 } as const;
const ROADWAY = { tone: 0.74, tint: [0.97, 1, 1], veins: 0.25 } as const;
const GALVANIZED = "#8d9092";
const RAIL_STEEL = "#3b2f2a";
const TAR = 0x74757a;
const PAVED_WITH_TAR = /asphalt/;

type Setting = Readonly<{ terrain: HeightGrid; waterLevel: number; concrete: Surface }>;

export function createBridges(decks: readonly Deck[], { terrain, waterLevel, concrete }: Setting): Group {
  const stone = concreteMaterial(concrete, CAST);
  const roadway = concreteMaterial(concrete, ROADWAY);
  const tar = new MeshStandardMaterial({ color: TAR, roughness: 0.95 });
  const paint = paintMaterial();
  const steels = new Map<string, Material>();
  const steelOf = (color: string): Material => {
    const steel = steels.get(color) ?? new MeshStandardMaterial({ color: new Color(color), roughness: 0.6, metalness: 0.25 });
    steels.set(color, steel);
    return steel;
  };
  const group = new Group();
  const add = (quads: readonly Quad[], material: Material): void => {
    if (quads.length > 0) group.add(new Mesh(quadsGeometry(quads), material));
  };
  for (const deck of decks) {
    const frame = deckFrame(deck);
    const drawn = deckFrame({ points: withSunkenLips(deck.points, { width: deck.width, heightAt: terrain.heightAt }) });
    const guards = guardsOf(deck, frame, decks.filter((other) => other !== deck && other.kind !== "rail"));
    const top = deck.kind === "rail" ? steelOf(RAIL_STEEL) : deck.kind === "path" ? stone : PAVED_WITH_TAR.test(deck.street?.surface ?? "") ? tar : roadway;
    add(topOf(deck, drawn), top);
    add(sidesOf(deck, drawn), deck.kind === "rail" ? steelOf(RAIL_STEEL) : stone);
    add(guards.steel, steelOf(deck.look?.color ?? GALVANIZED));
    add([...guards.concrete, ...supportsOf(deck, frame, { heightAt: terrain.heightAt, waterLevel })], stone);
  }
  for (const mesh of group.children) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return group.add(new Mesh(paintGeometry(decks.map((deck) => ({ ...deck, points: withSunkenLips(deck.points, { width: deck.width, heightAt: terrain.heightAt }) }))), paint));
}

const topOf = ({ width }: Deck, frame: DeckFrame): Quad[] => sweep(frame.rows, [[-width / 2, TOP_LIFT], [width / 2, TOP_LIFT]]).filter((_, index) => index % 2 === 0);

function sidesOf({ width }: Deck, frame: DeckFrame): Quad[] {
  const half = width / 2;
  return sweep(frame.rows, [[-half, -DECK_DEPTH], [-half, TOP_LIFT], [half, TOP_LIFT], [half, -DECK_DEPTH]]).filter((_, index) => index % 4 !== 1);
}

function paintGeometry(decks: readonly Deck[]): BufferGeometry {
  const painted = decks.flatMap((deck) => {
    if (deck.kind !== "road" || deck.street === undefined) return [];
    const street = { ...deck.street, width: deck.width, points: deck.points.map(({ x, z }) => [x, z] as [number, number]) };
    return planBridgeMarkings(street).flatMap((stripe) => stripeQuads(stripe, deck).map((quad) => ({ quad, color: PAINT[stripe.color] })));
  });
  const colors = painted.flatMap(({ color }) => Array.from({ length: 6 }, () => color).flat());
  return quadsGeometry(painted.map(({ quad }) => quad)).setAttribute("color", new Float32BufferAttribute(colors, 3));
}

function stripeQuads({ points, width }: Stripe, deck: Deck): Quad[] {
  const edges = stationsAlong(subdivide(points, 1)).map(({ x, z, sideX, sideZ }) =>
    [-width / 2, width / 2].map((out) => [x + sideX * out, (heightOnDeck(deck, x, z) ?? 0) + PAINT_LIFT, z + sideZ * out] as const));
  return edges.slice(1).flatMap(([toLeft, toRight], index) => {
    const [fromLeft, fromRight] = edges[index] ?? [];
    return fromLeft === undefined || fromRight === undefined || toLeft === undefined || toRight === undefined ? [] : [[fromLeft, toLeft, toRight, fromRight] as const];
  });
}
