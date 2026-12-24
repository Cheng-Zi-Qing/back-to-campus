import { CanvasTexture, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three";
import { requirePresent } from "../../invariant";
import { planBuilding } from "../buildings/massing";
import type { GroundHeight } from "../buildings/massing";
import { tintOf, wallFrame } from "../buildings/meshWriter";
import { planFascia } from "../buildings/shopfront";
import type { Building } from "../mapPackage";
import type { Signs } from "./createSigns";

type NameSpot = Readonly<{ name: string; x: number; z: number; placement: Matrix4; wide: number; high: number; color: string }>;

const READABLE_METERS = 90;
const PIXELS_PER_METER = 160;
const IN_FRONT = 0.155;
const LETTER_SHARE = 0.62;
const SHORTEST_BAND = 2.4;
const WIDEST = 9;
const SIDE_MARGIN = 0.3;
const BRIGHT = 0.25;
const LIGHT_LETTERS = "#f3efe4";
const DARK_LETTERS = "#26221d";

export function shopNameOf(name: string | null): string | null {
  const [spoken = ""] = (name ?? "").split(",");
  return spoken === "" || spoken.endsWith("Building") ? null : spoken;
}

function nameSpots(building: Building, groundAt: GroundHeight): NameSpot[] {
  const name = shopNameOf(building.name);
  if (building.type !== "shop" || name === null) return [];
  const [base] = planBuilding(building, groundAt).masses;
  return (base?.sides ?? []).flatMap(({ from, to, rows, recipe, isStreet }) => {
    const band = isStreet ? planFascia(rows) : null;
    const { at, length } = wallFrame(from, to);
    if (band === null || length < SHORTEST_BAND) return [];
    const [start, end, middle] = [at(0, 0, 0), at(1, 0, 0), at(length / 2, (band.bottom + band.top) / 2, IN_FRONT)];
    const along = new Vector3(end[0] - start[0], 0, end[2] - start[2]);
    const up = new Vector3(0, 1, 0);
    const placement = new Matrix4().makeBasis(along, up, along.clone().cross(up)).setPosition(...middle);
    const [red, green, blue] = tintOf(recipe.accent);
    const color = red * 0.2126 + green * 0.7152 + blue * 0.0722 > BRIGHT ? DARK_LETTERS : LIGHT_LETTERS;
    return [{ name, x: middle[0], z: middle[2], placement, wide: Math.min(WIDEST, length - 2 * SIDE_MARGIN), high: band.top - band.bottom, color }];
  });
}

export function createShopNames(buildings: readonly Building[], groundAt: GroundHeight): Signs {
  const spots = buildings.flatMap((building) => nameSpots(building, groundAt));
  const group = new Group();
  const shown = new Map<NameSpot, Mesh>();
  const follow: Signs["follow"] = ({ x, z }) => {
    for (const spot of spots) {
      const isReadable = Math.hypot(spot.x - x, spot.z - z) < READABLE_METERS;
      const known = shown.get(spot);
      if (known !== undefined) known.visible = isReadable;
      else if (isReadable) {
        const letters = createLetters(spot);
        shown.set(spot, letters);
        group.add(letters);
      }
    }
  };
  return { group, follow };
}

function createLetters({ name, placement, wide, high, color }: NameSpot): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wide * PIXELS_PER_METER);
  canvas.height = Math.round(high * PIXELS_PER_METER);
  const pen = requirePresent(canvas.getContext("2d"), "shop name canvas");
  const fontOf = (size: number): string => `700 ${size}px Georgia, "Times New Roman", serif`;
  const tallest = canvas.height * LETTER_SHARE;
  pen.font = fontOf(tallest);
  pen.font = fontOf(Math.floor(tallest * Math.min(1, canvas.width / pen.measureText(name).width)));
  pen.fillStyle = color;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillText(name, canvas.width / 2, canvas.height / 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const letters = new Mesh(new PlaneGeometry(wide, high), new MeshStandardMaterial({ map, roughness: 0.6, transparent: true, depthWrite: false }));
  letters.applyMatrix4(placement);
  return letters;
}
