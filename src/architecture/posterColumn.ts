import { LatheGeometry, Matrix4, Vector2 } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { YardSpot } from "./yardFurniture";

export const POSTER_COLUMN = { high: 3.25, foot: { radius: 0.4, high: 0.36 }, shaft: 0.32, dome: { radius: 0.49, bottom: 2.37, rim: 2.57, top: 2.95 } } as const;
const SIDES = 28;
const SUNK = 0.3;
const DOME_INSET = 0.07;
const DOME_STEPS = 6;
const POINT = 0.05;

type Profile = readonly (readonly [number, number])[];

function domeProfile(): Profile {
  const { high, dome } = POSTER_COLUMN;
  const curve = Array.from({ length: DOME_STEPS }, (_, step): readonly [number, number] => {
    const angle = (step / DOME_STEPS) * (Math.PI / 2);
    return [(dome.radius - DOME_INSET) * Math.cos(angle), dome.rim + (dome.top - dome.rim) * Math.sin(angle)];
  });
  return [[0, dome.bottom], [dome.radius, dome.bottom], [dome.radius, dome.rim], ...curve, [POINT, dome.top], [0, high]];
}

export function addPosterColumn(kit: Kit, { x, z, ground }: YardSpot): void {
  const { foot, shaft, dome } = POSTER_COLUMN;
  const place = new Matrix4().setPosition(x, ground, z);
  const add = (material: FacadeMaterial, profile: Profile): void => kit.add(material, new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), SIDES), place);
  add("darkRoof", [[foot.radius, -SUNK], [foot.radius, foot.high], [shaft, foot.high + 0.04], [shaft, dome.bottom + 0.02], [0, dome.bottom + 0.02]]);
  add("copperSheet", domeProfile());
}
