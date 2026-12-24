import { CylinderGeometry, Matrix4, Quaternion, Vector3 } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { PlanPoint } from "./parts";

type Corner = readonly [number, number, number];
export type Bar = Readonly<{ from: Corner; to: Corner }>;
export type SpaceFrame = Readonly<{
  spotAt: (along: number, across: number) => PlanPoint;
  module: number;
  reach: number;
  isNode: (column: number, row: number) => boolean;
  chordAt: (spot: PlanPoint) => number;
  deckAt: (spot: PlanPoint) => number;
}>;

const FEET = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
const BAR_SIDES = 6;
const UPRIGHT = new Vector3(0, 1, 0);

export function turnedGrid(center: PlanPoint, degrees: number): SpaceFrame["spotAt"] {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return (along, across) => ({ x: center.x + along * cos + across * sin, z: center.z - along * sin + across * cos });
}

export function planSpaceFrame({ spotAt, module, reach, isNode, chordAt, deckAt }: SpaceFrame): Readonly<{ chords: readonly Bar[]; legs: readonly Bar[] }> {
  const pointAt = (column: number, row: number, heightAt: (spot: PlanPoint) => number): Corner => {
    const spot = spotAt(column * module, row * module);
    return [spot.x, heightAt(spot), spot.z];
  };
  const isStanding = (column: number, row: number): boolean => Math.max(Math.abs(column), Math.abs(row)) <= reach && isNode(column, row);
  const span = Array.from({ length: 2 * reach + 1 }, (_, index) => index - reach);
  const nodes = span.flatMap((column) => span.map((row) => ({ column, row }))).filter(({ column, row }) => isStanding(column, row));
  return {
    legs: nodes.flatMap(({ column, row }) => FEET.map(([right, down]): Bar => ({ from: pointAt(column + right, row + down, deckAt), to: pointAt(column, row, chordAt) }))),
    chords: nodes.flatMap(({ column, row }) =>
      ([[column + 1, row], [column, row + 1]] as const)
        .filter(([nextColumn, nextRow]) => isStanding(nextColumn, nextRow))
        .map(([nextColumn, nextRow]): Bar => ({ from: pointAt(column, row, chordAt), to: pointAt(nextColumn, nextRow, chordAt) }))),
  };
}

export function addSpaceFrame(kit: Kit, { frame, material, thickness }: Readonly<{ frame: SpaceFrame; material: FacadeMaterial; thickness: number }>): void {
  const { chords, legs } = planSpaceFrame(frame);
  for (const bar of [...chords, ...legs]) addBar(kit, bar, { material, thickness });
}

export function addBar(kit: Kit, { from, to }: Bar, { material, thickness }: Readonly<{ material: FacadeMaterial; thickness: number }>): void {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const along = end.clone().sub(start);
  const length = along.length();
  const turn = new Quaternion().setFromUnitVectors(UPRIGHT, along.normalize());
  const middle = start.add(end).multiplyScalar(0.5);
  kit.add(material, new CylinderGeometry(thickness / 2, thickness / 2, length, BAR_SIDES, 1, true), new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)));
}
