import type { Area } from "../world/mapPackage";
import type { Spot } from "./destinations";

export type MapView = Spot & Readonly<{ scale: number }>;
export type Size = Readonly<{ width: number; height: number }>;
export type ScreenPoint = Readonly<{ left: number; top: number }>;
export type LabelBox = ScreenPoint & Size;
type Zoom = Readonly<{ pointer: ScreenPoint; factor: number; limits: Readonly<{ min: number; max: number }> }>;

export const toScreen = (view: MapView, { width, height }: Size, { x, z }: Spot): ScreenPoint => ({ left: width / 2 + (x - view.x) * view.scale, top: height / 2 + (z - view.z) * view.scale });

export const toSpot = (view: MapView, { width, height }: Size, { left, top }: ScreenPoint): Spot => ({ x: view.x + (left - width / 2) / view.scale, z: view.z + (top - height / 2) / view.scale });

export function zoomAt(view: MapView, size: Size, { pointer, factor, limits }: Zoom): MapView {
  const fixed = toSpot(view, size, pointer);
  const scale = Math.min(limits.max, Math.max(limits.min, view.scale * factor));
  return { x: fixed.x - (pointer.left - size.width / 2) / scale, z: fixed.z - (pointer.top - size.height / 2) / scale, scale };
}

export const fitArea = ({ west, east, north, south }: Area, { width, height }: Size): MapView => ({ x: (west + east) / 2, z: (north + south) / 2, scale: Math.min(width / (east - west), height / (south - north)) });

const overlaps = (a: LabelBox, b: LabelBox): boolean => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

export function placeLabels<Label extends LabelBox>(labels: readonly Label[]): Label[] {
  return labels.reduce<Label[]>((kept, label) => (kept.some((other) => overlaps(other, label)) ? kept : [...kept, label]), []);
}
