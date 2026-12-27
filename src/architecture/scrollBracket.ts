import { ExtrudeGeometry, Matrix4, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type ScrollBracket = Readonly<{ x: number; top: number; high: number; width: number; out: number; stone: FacadeMaterial }>;
const FOOT_SHARE = 0.3;
const CURVE_SEGMENTS = 8;

export function addScrollBracket(kit: Kit, frame: FacadeFrame, { x, top, high, width, out, stone }: ScrollBracket): void {
  const at = (share: number, level: number): readonly [number, number] => [share * out, top - level * high];
  const side = new Shape()
    .moveTo(0, top)
    .lineTo(...at(1, 0))
    .lineTo(...at(1, 0.12))
    .bezierCurveTo(...at(1.02, 0.4), ...at(0.62, 0.42), ...at(0.5, 0.58))
    .bezierCurveTo(...at(0.36, 0.72), ...at(0.5, 0.78), ...at(FOOT_SHARE + 0.12, 0.92))
    .bezierCurveTo(...at(FOOT_SHARE, 1), ...at(0.15, 1), ...at(0, 1))
    .lineTo(0, top);
  const outward = new Matrix4().makeRotationY(-Math.PI / 2);
  kit.add(stone, new ExtrudeGeometry(side, { depth: width, bevelEnabled: false, curveSegments: CURVE_SEGMENTS }), placedIn(frame, x + width / 2, 0, 0).multiply(outward));
}
