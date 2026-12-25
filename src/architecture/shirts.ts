import { Color, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, Shape, ShapeGeometry } from "three";
import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Seat } from "./grandstand";

const BODY = { half: 0.17, long: 0.4 } as const;
const SLEEVE = { half: 0.23, long: 0.15 } as const;
const COLLAR = 0.06;
const AWAY_FROM_BENCH = 0.02;
const ABOVE_BENCH = 0.015;
const MOST_CROOKED = 0.09;
const SHADES = [0.88, 1.06] as const;

export type Shirt = Readonly<{ seat: Seat; color: number }>;

export function createShirts(shirts: readonly Shirt[], random: Random): InstancedMesh {
  const mesh = new InstancedMesh(shirtShape(), new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide }), shirts.length);
  const place = new Object3D();
  place.rotation.order = "YXZ";
  shirts.forEach(({ seat: { x, y, z, heading }, color }, index) => {
    place.position.set(x - Math.sin(heading) * AWAY_FROM_BENCH, y + ABOVE_BENCH, z - Math.cos(heading) * AWAY_FROM_BENCH);
    place.rotation.set(0, heading + Math.PI, randomBetween(random, -MOST_CROOKED, MOST_CROOKED));
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
    mesh.setColorAt(index, new Color(color).multiplyScalar(randomBetween(random, ...SHADES)));
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function shirtShape(): ShapeGeometry {
  const outline = new Shape();
  outline.moveTo(-SLEEVE.half, 0).lineTo(-COLLAR, 0).quadraticCurveTo(0, -COLLAR, COLLAR, 0).lineTo(SLEEVE.half, 0).lineTo(SLEEVE.half, -SLEEVE.long);
  outline.lineTo(BODY.half, -SLEEVE.long).lineTo(BODY.half, -BODY.long).lineTo(-BODY.half, -BODY.long).lineTo(-BODY.half, -SLEEVE.long).lineTo(-SLEEVE.half, -SLEEVE.long).closePath();
  return new ShapeGeometry(outline, 4);
}
