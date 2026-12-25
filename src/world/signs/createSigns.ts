import { ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, SRGBColorSpace, Vector3 } from "three";
import type { BufferGeometry, Material } from "three";
import { requirePresent } from "../../invariant";
import { keptTexture, penOf } from "../../keptPicture";
import type { KeptTexture } from "../../keptPicture";
import type { GroundHeight } from "../buildings/massing";
import type { MapSummary } from "../mapPackage";
import type { Ring } from "../rings";
import type { Sign } from "./placeSigns";

type SignColors = MapSummary["signColors"];
export type Signs = Readonly<{ group: Group; follow: (viewer: Readonly<{ x: number; z: number }>) => void }>;

export const SIGN_SIZE = { width: 1.3, thick: 0.3, base: 0.55, low: 2.15, high: 2.38, edge: 0.13 } as const;
const READABLE_METERS = 70;
const PIXELS_PER_METER = 420;
export const SIGN_FACE = { width: SIGN_SIZE.width - SIGN_SIZE.edge - 0.06, bottom: SIGN_SIZE.base + 0.12, top: SIGN_SIZE.low - 0.06 } as const;

export function createSigns(signs: readonly Sign[], colors: SignColors, groundAt: GroundHeight): Signs {
  const stone = new MeshStandardMaterial({ color: colors.stone, roughness: 0.92 });
  const panel = new MeshStandardMaterial({ color: colors.panel, roughness: 0.45, metalness: 0.2 });
  const placements = signs.map((sign) => placementOf(sign, groundAt));
  const group = new Group();
  for (const [geometry, material] of [[stoneShape(), stone], [panelShape(), panel]] as const) group.add(copies(geometry, material, placements));
  const faces = new Map<number, Group>();
  const follow: Signs["follow"] = ({ x, z }) => {
    signs.forEach((sign, index) => {
      const isReadable = Math.hypot(sign.x - x, sign.z - z) < READABLE_METERS;
      const known = faces.get(index);
      if (known !== undefined) known.visible = isReadable;
      else if (isReadable) {
        const face = createFaces(sign, colors, requirePresent(placements[index], "sign placement"));
        faces.set(index, face);
        group.add(face);
      }
    });
  };
  return { group, follow };
}

export const signRings = (signs: readonly Sign[]): Ring[] =>
  signs.map(({ x, z, facing: [outX, outZ], scale }) => {
    const [halfWide, halfThick] = [(SIGN_SIZE.width * scale) / 2, (SIGN_SIZE.thick * scale) / 2];
    return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([side, front]) => [x + outZ * side * halfWide + outX * front * halfThick, z - outX * side * halfWide + outZ * front * halfThick] as const);
  });

function placementOf({ x, z, facing: [outX, outZ], scale }: Sign, groundAt: GroundHeight): Matrix4 {
  return new Matrix4().makeBasis(new Vector3(outZ, 0, -outX), new Vector3(0, 1, 0), new Vector3(outX, 0, outZ)).scale(new Vector3(scale, scale, scale)).setPosition(x, groundAt(x, z), z);
}

function copies(geometry: BufferGeometry, material: Material, placements: readonly Matrix4[]): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, placements.length);
  placements.forEach((placement, index) => mesh.setMatrixAt(index, placement));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const topAt = (x: number): number => SIGN_SIZE.low + (SIGN_SIZE.high - SIGN_SIZE.low) * Math.sin(((x + SIGN_SIZE.width / 2) / SIGN_SIZE.width) * (Math.PI / 2));

function slab(left: number, right: number, bottom: number, thick: number): BufferGeometry {
  const outline = new Shape().moveTo(left, bottom).lineTo(right, bottom);
  for (let step = 0; step <= 8; step++) {
    const x = right + ((left - right) * step) / 8;
    outline.lineTo(x, topAt(x));
  }
  return new ExtrudeGeometry(outline.closePath(), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
}

function stoneShape(): BufferGeometry {
  const [left, right] = [-SIGN_SIZE.width / 2, SIGN_SIZE.width / 2];
  const inner = left + SIGN_SIZE.edge;
  const outline = new Shape().moveTo(left, -0.5).lineTo(right, -0.5).lineTo(right, SIGN_SIZE.base).lineTo(inner, SIGN_SIZE.base).lineTo(inner, topAt(inner)).lineTo(left, topAt(left)).closePath();
  return new ExtrudeGeometry(outline, { depth: SIGN_SIZE.thick, bevelEnabled: false }).translate(0, 0, -SIGN_SIZE.thick / 2);
}

const panelShape = (): BufferGeometry => slab(-SIGN_SIZE.width / 2 + SIGN_SIZE.edge, SIGN_SIZE.width / 2, SIGN_SIZE.base, SIGN_SIZE.thick - 0.05);

function createFaces(sign: Sign, colors: SignColors, placement: Matrix4): Group {
  const faces = new Group();
  const height = SIGN_FACE.top - SIGN_FACE.bottom;
  const material = new MeshStandardMaterial({ map: drawFace(sign, colors), roughness: 0.5, transparent: true });
  for (const side of [1, -1]) {
    const face = new Mesh(new PlaneGeometry(SIGN_FACE.width, height), material);
    const turn = new Matrix4().makeRotationY(side === 1 ? 0 : Math.PI).setPosition(SIGN_SIZE.edge / 2, (SIGN_FACE.top + SIGN_FACE.bottom) / 2, side * (SIGN_SIZE.thick / 2 - 0.02));
    face.applyMatrix4(placement.clone().multiply(turn));
    faces.add(face);
  }
  return faces;
}

function drawFace({ title, address }: Sign, colors: SignColors): KeptTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(SIGN_FACE.width * PIXELS_PER_METER);
  canvas.height = Math.round((SIGN_FACE.top - SIGN_FACE.bottom) * PIXELS_PER_METER);
  const pen = penOf(canvas, "sign canvas");
  const margin = canvas.width * 0.07;
  const usable = canvas.width - 2 * margin;
  pen.fillStyle = colors.lettering;
  pen.textBaseline = "top";
  const size = fittingSize(pen, title, usable);
  let y = margin;
  pen.font = `700 ${size}px Helvetica, Arial, sans-serif`;
  for (const row of wrapWords(title, (text) => pen.measureText(text).width <= usable)) {
    pen.fillText(row, margin, y);
    y += size * 1.14;
  }
  if (address !== null) {
    pen.font = `400 ${Math.round(canvas.width * 0.062)}px Helvetica, Arial, sans-serif`;
    pen.fillText(address, margin, y + size * 0.45, usable);
  }
  drawMark(pen, colors, margin);
  const texture = keptTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function drawMark(pen: CanvasRenderingContext2D, { accent, wordmark }: SignColors, margin: number): void {
  const { width, height } = pen.canvas;
  const mark = { width: width * 0.27, height: width * 0.1 };
  pen.fillStyle = accent;
  if (wordmark === undefined) {
    pen.fillRect(margin, height - margin - mark.height, mark.width, mark.height);
    return;
  }
  pen.font = `900 ${Math.round(mark.height * 1.35)}px Rockwell, "Roboto Slab", Georgia, serif`;
  pen.fillText(wordmark, margin, height - margin - mark.height * 1.35, mark.width);
}

const MOST_ROWS = 5;

function fittingSize(pen: CanvasRenderingContext2D, title: string, usable: number): number {
  for (let size = Math.round(usable * 0.155); size > 20; size -= 4) {
    pen.font = `700 ${size}px Helvetica, Arial, sans-serif`;
    const fits = (text: string): boolean => pen.measureText(text).width <= usable;
    if (title.split(" ").every(fits) && wrapWords(title, fits).length <= MOST_ROWS) return size;
  }
  return 20;
}

export function wrapWords(title: string, fits: (text: string) => boolean): string[] {
  return title.split(" ").reduce<string[]>((rows, word) => {
    const last = rows.at(-1);
    return last !== undefined && fits(`${last} ${word}`) ? [...rows.slice(0, -1), `${last} ${word}`] : [...rows, word];
  }, []);
}
