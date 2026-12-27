import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Shape, Vector3 } from "three";
import { joined } from "./loft";

const PAINT = { steel: 0x8b8f96, maple: 0xb98a55, grip: 0x17181a, wheel: 0xece5d2 } as const;
export const DECK = { long: 0.8, wide: 0.205, thick: 0.011, top: 0.115 } as const;
const WHEEL = { radius: 0.027, wide: 0.034, aside: 0.078, along: 0.225 } as const;
export const WHEELS_AT: readonly (readonly [number, number])[] = [-1, 1].flatMap((side) => [-1, 1].map((end) => [side * WHEEL.aside, end * WHEEL.along] as const));

export type Board = Readonly<{ group: Group; deck: Mesh; wheels: Mesh }>;

function painted(shape: BufferGeometry, color: number, by = new Matrix4()): BufferGeometry {
  const whole = (shape.index === null ? shape : shape.toNonIndexed()).applyMatrix4(by);
  const { r, g, b } = new Color(color);
  const count = whole.getAttribute("position").count;
  whole.setAttribute("color", new BufferAttribute(Float32Array.from({ length: count * 3 }, (_, index) => [r, g, b][index % 3] ?? 0), 3));
  whole.deleteAttribute("uv");
  return whole;
}
const at = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);

export function createBoard(): Board {
  const outline = new Shape();
  const [half, end] = [DECK.wide / 2, DECK.long / 2 - DECK.wide / 2];
  outline.moveTo(-half, -end);
  outline.absarc(0, -end, half, Math.PI, 0, false);
  outline.lineTo(half, end);
  outline.absarc(0, end, half, 0, Math.PI, false);
  const plate = (thick: number, y: number, color: number): BufferGeometry => {
    const flat = new ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 12, steps: 1 });
    const split = withRows(flat.applyMatrix4(new Matrix4().makeRotationX(-Math.PI / 2)));
    const place = split.getAttribute("position");
    for (let corner = 0; corner < place.count; corner++) {
      const [x, z] = [place.getX(corner), place.getZ(corner)];
      const kick = Math.max(0, Math.abs(z) - 0.255);
      place.setY(corner, place.getY(corner) + y + kick * 0.42 + Math.max(0, kick - 0.03) * 0.12 + 0.35 * x * x);
    }
    split.computeVertexNormals();
    return painted(split, color);
  };
  const rollers = WHEELS_AT.map(([x, z]) => painted(new CylinderGeometry(WHEEL.radius, WHEEL.radius, WHEEL.wide, 16), PAINT.wheel, at(x, WHEEL.radius, z).multiply(new Matrix4().makeRotationZ(Math.PI / 2))));
  const axles = [-1, 1].map((end_) =>
    painted(new CylinderGeometry(0.009, 0.009, WHEEL.aside * 2, 8), PAINT.steel, at(0, WHEEL.radius, end_ * WHEEL.along).multiply(new Matrix4().makeRotationZ(Math.PI / 2))));
  const trucks = [-1, 1].flatMap((end_) => [
    painted(new CylinderGeometry(0.018, 0.03, 0.05, 8), PAINT.steel, at(0, 0.06, end_ * (WHEEL.along - 0.006))),
    painted(new BoxGeometry(0.055, 0.012, 0.085), PAINT.steel, at(0, 0.094, end_ * WHEEL.along)),
  ]);
  const finish = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  const deck = new Mesh(joined([plate(DECK.thick - 0.002, DECK.top - DECK.thick, PAINT.maple), plate(0.0015, DECK.top - 0.0018, PAINT.grip), ...trucks]), finish);
  const wheels = new Mesh(joined([...rollers, ...axles]), finish);
  for (const part of [deck, wheels]) part.receiveShadow = true;
  return { group: new Group().add(deck, wheels), deck, wheels };
}

const ROWS = 26;
function withRows(shape: BufferGeometry): BufferGeometry {
  const place = shape.getAttribute("position");
  const triangles = Array.from({ length: place.count / 3 }, (_, index) => [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(place, index * 3 + corner)) as [Vector3, Vector3, Vector3]);
  const step = DECK.long / ROWS;
  const split = (triangle: [Vector3, Vector3, Vector3]): readonly [Vector3, Vector3, Vector3][] => {
    const [a, b, c] = triangle;
    const sides = [[a, b, c], [b, c, a], [c, a, b]] as const;
    const longest = sides.reduce((best, side) => (Math.abs(side[0].z - side[1].z) > Math.abs(best[0].z - best[1].z) ? side : best));
    if (Math.abs(longest[0].z - longest[1].z) <= step) return [triangle];
    const middle = longest[0].clone().lerp(longest[1], 0.5);
    return [...split([longest[0], middle, longest[2]]), ...split([middle, longest[1], longest[2]])];
  };
  const corners = triangles.flatMap(split).flat();
  const fine = shape.clone();
  for (const name of Object.keys(fine.attributes)) fine.deleteAttribute(name);
  fine.clearGroups();
  fine.setAttribute("position", new BufferAttribute(Float32Array.from(corners.flatMap(({ x, y, z }) => [x, y, z])), 3));
  fine.computeVertexNormals();
  return fine;
}
