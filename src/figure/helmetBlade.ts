import { BufferGeometry, Shape, Vector2, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { MIDDLE } from "./helmetShell";
import { tinted } from "./surface";

type Blade = Readonly<{ tall: number; thick: number; color: number }>;

export function blade(places: readonly Vector3[], { tall, thick, color }: Blade): BufferGeometry {
  const corners = [[-0.5, -0.32], [-0.5, 0.32], [-0.2, 0.5], [0.5, 0.22], [0.5, -0.22], [-0.2, -0.5]] as const;
  const outline = new Shape(corners.map(([out, up]) => new Vector2(out * thick, up * tall)));
  const rings = places.map((place, index) => {
    const ahead = requirePresent(places[Math.min(places.length - 1, index + 1)], "next").clone().sub(requirePresent(places[Math.max(0, index - 1)], "last")).normalize();
    const out = new Vector3(place.x, 0, place.z - MIDDLE).addScaledVector(ahead, -new Vector3(place.x, 0, place.z - MIDDLE).dot(ahead)).normalize();
    const up = ahead.clone().cross(out).normalize();
    if (up.y < 0) up.negate();
    return outline.getPoints().slice(0, corners.length).map(({ x, y }) => place.clone().addScaledVector(out, x).addScaledVector(up, y));
  });
  const at = (ring: number, corner: number): Vector3 => requirePresent(rings[ring]?.[corner % corners.length], "corner of a blade");
  const walls = rings.slice(1).flatMap((_, ring) => corners.flatMap((__, corner) => [at(ring, corner), at(ring + 1, corner), at(ring, corner + 1), at(ring, corner + 1), at(ring + 1, corner), at(ring + 1, corner + 1)]));
  const caps = [0, rings.length - 1].flatMap((ring) => corners.slice(2).flatMap((_, corner) => [at(ring, 0), at(ring, corner + 1), at(ring, corner + 2)]));
  const shape = new BufferGeometry().setFromPoints([...walls, ...caps]);
  shape.computeVertexNormals();
  const [spots, normals] = [shape.getAttribute("position"), shape.getAttribute("normal")];
  const middle = new Vector3();
  const flipped = [...walls, ...caps].flatMap((_, corner, all) => {
    if (corner % 3 > 0) return [];
    const three = [all[corner], all[corner + 1], all[corner + 2]] as [Vector3, Vector3, Vector3];
    middle.copy(three[0]).add(three[1]).add(three[2]).divideScalar(3);
    const nearest = places.reduce((best, place) => (place.distanceToSquared(middle) < best.distanceToSquared(middle) ? place : best));
    return new Vector3().fromBufferAttribute(normals, corner).dot(middle.sub(nearest)) < 0 ? [three[0], three[2], three[1]] : three;
  });
  spots.array.set(flipped.flatMap((place) => place.toArray()));
  shape.computeVertexNormals();
  return tinted(shape, color);
}
