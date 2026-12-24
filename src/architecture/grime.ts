import { Float32BufferAttribute } from "three";
import type { BufferGeometry } from "three";

export const GRIME = "grime";

export function withGrime(geometry: BufferGeometry, amountAt: (x: number, y: number, z: number) => number): BufferGeometry {
  const position = geometry.getAttribute("position");
  const amounts = Array.from({ length: position.count }, (_, index) => amountAt(position.getX(index), position.getY(index), position.getZ(index)));
  return geometry.clone().setAttribute(GRIME, new Float32BufferAttribute(amounts, 1));
}
