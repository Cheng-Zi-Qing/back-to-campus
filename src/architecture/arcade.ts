import { ExtrudeGeometry, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";
import { archedWall, halfRing } from "./romanesque";
import type { Arch, ArchedWall } from "./romanesque";

export type ArchFill = "open" | "blind" | "glazed";
export type Arcade = Omit<ArchedWall, "width"> & Readonly<{ material: FacadeMaterial; fill: ArchFill }>;

const RING = { wide: 0.24, out: 0.05 } as const;
const BLIND_BACK = 0.14;
const GLASS_BACK = 0.3;
const PANE = 0.62;
const BAR = 0.05;

export function addArcade(kit: Kit, frame: FacadeFrame, { material, fill, bottom, top, depth, arches }: Arcade): void {
  kit.add(material, archedWall({ width: frame.width, bottom, top, depth, arches }), placedIn(frame, 0, 0, -depth));
  for (const arch of arches) {
    kit.add(material, halfRing(arch.radius, arch.radius + RING.wide, RING.out), placedIn(frame, arch.x, arch.springing, 0));
    if (fill === "blind") kit.add(material, archShape(arch), placedIn(frame, 0, 0, -BLIND_BACK));
    if (fill === "glazed") addArchGlass(kit, frame, arch);
  }
}

function archShape({ x, floor, springing, radius }: Arch): ExtrudeGeometry {
  const outline = new Shape().moveTo(x - radius, floor).lineTo(x + radius, floor).lineTo(x + radius, springing).absarc(x, springing, radius, 0, Math.PI, false).lineTo(x - radius, floor);
  return new ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false, curveSegments: 16 });
}

export function addArchGlass(kit: Kit, frame: FacadeFrame, arch: Arch & Readonly<{ bars?: FacadeMaterial }>): void {
  const { x, floor, springing, radius, bars = "bronze" } = arch;
  const [back, front] = [-GLASS_BACK + 0.02, -GLASS_BACK + 0.08];
  kit.add("glass", archShape(arch), placedIn(frame, 0, 0, -GLASS_BACK));
  const columns = Math.max(2, Math.round((2 * radius) / PANE));
  for (let column = 0; column <= columns; column++) {
    const offset = -radius + (2 * radius * column) / columns;
    addBox(kit, frame, bars, { x: x + offset, bottom: floor, top: springing + Math.sqrt(Math.max(0, radius ** 2 - offset ** 2)), width: BAR, back, front });
  }
  const rows = Math.max(1, Math.round((springing - floor) / PANE));
  for (let row = 0; row <= rows; row++) {
    const level = floor + ((springing - floor) * row) / rows;
    addBox(kit, frame, bars, { x, bottom: level - BAR / 2, top: level + BAR / 2, width: 2 * radius, back, front });
  }
}
