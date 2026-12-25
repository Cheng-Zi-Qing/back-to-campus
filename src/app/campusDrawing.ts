import { requirePresent } from "../invariant";
import { penOf } from "../keptPicture";
import type { Area, MapSummary } from "../world/mapPackage";
import type { Spot } from "./destinations";
import { paintRelief } from "./mapRelief";
import type { MapStyle } from "./mapStyle";
import { toScreen } from "./mapView";
import type { MapView, ScreenPoint, Size } from "./mapView";

const WALKING: ReadonlySet<string> = new Set(["footway", "path", "steps", "cycleway", "pedestrian", "corridor"]);
const LINE_GROUP_METERS = 2;
const HAIRLINE_PIXELS = 0.6;

type Terrain = Readonly<{ area: Area; centimeters: Int16Array; waterLevel: number }>;
export type CampusDrawing = Readonly<{ style: MapStyle; draw: (context: CanvasRenderingContext2D, view: MapView, size: Size) => void }>;

export function createCampusDrawing(summary: MapSummary, { centimeters, style }: Readonly<{ centimeters: Int16Array; style: MapStyle }>): CampusDrawing {
  const relief = drawRelief({ area: summary.areaMeters, centimeters, waterLevel: summary.waterLevel }, style);
  const { west, north, east, south } = summary.areaMeters;
  const above = summary.lines.filter(({ tunnel }) => !tunnel);
  const streets = byWidth(above.filter(({ kind }) => !WALKING.has(kind)));
  const paths = byWidth(above.filter(({ kind }) => WALKING.has(kind)));
  const lots = outline(summary.lots);
  const rails = trace(summary.rails.map(({ points }) => points));
  const university = outline(summary.buildings.filter(({ isUniversity, isLandmark }) => isUniversity || isLandmark).map(({ ring }) => ring));
  const others = outline(summary.buildings.filter(({ isUniversity, isLandmark }) => !isUniversity && !isLandmark).map(({ ring }) => ring));
  const draw: CampusDrawing["draw"] = (context, view, size) => {
    const origin = toScreen(view, size, { x: 0, z: 0 });
    context.save();
    context.fillStyle = style.land;
    context.fillRect(0, 0, size.width, size.height);
    context.translate(origin.left, origin.top);
    context.scale(view.scale, view.scale);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.imageSmoothingEnabled = true;
    context.drawImage(relief, west, north, east - west, south - north);
    context.fillStyle = style.lot;
    context.fill(lots);
    const hairline = HAIRLINE_PIXELS / view.scale;
    strokeAll(context, paths, { color: style.path, extra: 0, least: hairline });
    strokeAll(context, streets, { color: style.kerb, extra: 1.4, least: hairline * 2 });
    strokeAll(context, streets, { color: style.street, extra: 0, least: hairline });
    context.strokeStyle = style.rail;
    context.lineWidth = Math.max(1.4, hairline);
    context.stroke(rails);
    context.lineWidth = hairline;
    for (const [shape, color, wall] of [[others, style.building, style.wall], [university, style.university, style.universityWall]] as const) {
      context.fillStyle = color;
      context.strokeStyle = wall;
      context.fill(shape);
      context.stroke(shape);
    }
    context.restore();
  };
  return { style, draw };
}

type Arrow = ScreenPoint & Readonly<{ heading: number; style: MapStyle }>;

export function drawArrow(context: CanvasRenderingContext2D, { left, top, heading, style }: Arrow): void {
  context.save();
  context.translate(left, top);
  context.rotate(-heading);
  context.beginPath();
  context.moveTo(0, -11);
  context.lineTo(7.5, 8);
  context.lineTo(0, 4);
  context.lineTo(-7.5, 8);
  context.closePath();
  context.fillStyle = style.arrow;
  context.strokeStyle = style.arrowRim;
  context.lineWidth = 2;
  context.lineJoin = "round";
  context.stroke();
  context.fill();
  context.restore();
}

export function fitCanvas(canvas: HTMLCanvasElement): Readonly<{ context: CanvasRenderingContext2D; size: Size }> {
  const [width, height, ratio] = [canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio];
  const [pixelsWide, pixelsHigh] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
  const context = requirePresent(canvas.getContext("2d"), "map drawing context");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { context, size: { width, height } };
}

type Line = MapSummary["lines"][number];
type WidthGroup = Readonly<{ width: number; shape: Path2D }>;
type Points = readonly (readonly [number, number])[];

function byWidth(lines: readonly Line[]): WidthGroup[] {
  const rounded = ({ width }: Line): number => Math.max(1, Math.round(width / LINE_GROUP_METERS)) * LINE_GROUP_METERS;
  return [...new Set(lines.map(rounded))].map((width) => ({ width, shape: trace(lines.filter((line) => rounded(line) === width).map(({ points }) => points)) }));
}

function strokeAll(context: CanvasRenderingContext2D, groups: readonly WidthGroup[], { color, extra, least }: Readonly<{ color: string; extra: number; least: number }>): void {
  context.strokeStyle = color;
  for (const { width, shape } of groups) {
    context.lineWidth = Math.max(width + extra, least);
    context.stroke(shape);
  }
}

function trace(lines: readonly Points[], isClosed = false): Path2D {
  const shape = new Path2D();
  for (const points of lines) {
    points.forEach(([x, z], index) => (index === 0 ? shape.moveTo(x, z) : shape.lineTo(x, z)));
    if (isClosed) shape.closePath();
  }
  return shape;
}

const outline = (rings: readonly Points[]): Path2D => trace(rings, true);

function drawRelief({ area, centimeters, waterLevel }: Terrain, { terrain }: MapStyle): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = area.east - area.west;
  canvas.height = area.south - area.north;
  const context = penOf(canvas, "relief drawing context");
  const painted = new ImageData(paintRelief({ width: canvas.width, centimeters, waterLevel }, terrain), canvas.width);
  const paint = (): void => context.putImageData(painted, 0, 0);
  paint();
  canvas.addEventListener("contextrestored", paint);
  return canvas;
}

export type Standing = Spot & Readonly<{ heading: number }>;
