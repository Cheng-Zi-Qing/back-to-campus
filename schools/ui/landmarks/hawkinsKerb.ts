import { CylinderGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const HAWKINS_KERB = { wallX: -1134.5, road: 7.8 } as const;

const WALL = { north: 285, south: 345, high: 1.6, thick: 0.3, foot: 0.4 } as const;
const CANOPY = { north: 298, south: 335, deep: 3.2, over: 0.2, underside: 3.75, slab: 0.15 } as const;
const TUBE = { radius: 0.3, sides: 16 } as const;
const POSTS = { apart: 4.6, thick: 0.18, behind: 0.3 } as const;

const frame: FacadeFrame = facadeFrame({ x: HAWKINS_KERB.wallX, z: WALL.south }, { x: HAWKINS_KERB.wallX, z: WALL.north });
const along = (z: number): number => z - WALL.north;
const wallTop = HAWKINS_KERB.road + WALL.high;
const canopyLow = HAWKINS_KERB.road + CANOPY.underside;
const canopyMiddle = (along(CANOPY.north) + along(CANOPY.south)) / 2;
const canopyLong = CANOPY.south - CANOPY.north;

export const hawkinsKerbWalls: readonly Ring[] = [[[HAWKINS_KERB.wallX, WALL.north], [HAWKINS_KERB.wallX + WALL.thick, WALL.north], [HAWKINS_KERB.wallX + WALL.thick, WALL.south], [HAWKINS_KERB.wallX, WALL.south]]];

function addPosts(kit: Kit): void {
  const count = Math.round(canopyLong / POSTS.apart);
  for (let post = 0; post <= count; post++) {
    const x = along(CANOPY.north) + (post * canopyLong) / count;
    addBox(kit, frame, "lightMetal", { x, bottom: wallTop - WALL.foot, top: canopyLow, width: POSTS.thick, back: -WALL.thick - POSTS.behind - POSTS.thick, front: -WALL.thick - POSTS.behind });
  }
}

export function buildHawkinsKerb(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBox(kit, frame, "formedConcrete", { x: along(WALL.south) / 2, bottom: HAWKINS_KERB.road - WALL.foot, top: wallTop, width: WALL.south - WALL.north, back: -WALL.thick, front: 0 });
  addBox(kit, frame, "paleMetal", { x: canopyMiddle, bottom: canopyLow, top: canopyLow + CANOPY.slab, width: canopyLong, back: -CANOPY.deep, front: CANOPY.over });
  kit.add("lightMetal", new CylinderGeometry(TUBE.radius, TUBE.radius, canopyLong, TUBE.sides), placedIn(frame, canopyMiddle, canopyLow + TUBE.radius, CANOPY.over).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
  addPosts(kit);
  return kit.build();
}
