import { BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { requirePresent } from "../../../src/invariant";
import type { Random } from "../../../src/random";

const YARD = 0.9144;
const CENTER = { x: -1241.7, z: 295.9, y: -0.86 } as const;
const BORDER = 5;
const WHITE_BORDER = 1.4;
const COACH_STRIP = { from: 27.6 * YARD, to: 92.4 * YARD, wide: 0.9 } as const;
const DASH = { away: 3.7, long: 0.35, step: 0.95 } as const;
const SURROUND = { x: [-1274.6, -1210.2], z: [231, 361.2], y: -0.9, color: 0x294c31 } as const;
const SIZE = { wide: 160 / 3 * YARD, long: 120 * YARD } as const;
export const FIELD = { place: "kinnick", center: CENTER, ...SIZE } as const;
const PIXELS = 26;
const LINE = 0.14;
const COLORS = { turf: ["#2f5a37", "#2b5333"], around: "#294c31", line: "#eef0ea", endZone: "#1b1d26", letters: "#d99a35" } as const;
const POST = { wide: 5.64, bar: 3.05, top: 12.2, thick: 0.16, back: 1.6 } as const;
const HASH_FROM_SIDE = 20 * YARD;
const NUMBERS_FROM_SIDE = 8 * YARD;

export function createKinnickField(random: Random): Group {
  const group = new Group();
  const texture = new CanvasTexture(paintField(random));
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const turf = new Mesh(new PlaneGeometry(SIZE.wide + 2 * BORDER, SIZE.long + 2 * BORDER).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: texture, roughness: 0.95 }));
  turf.position.set(CENTER.x, CENTER.y, CENTER.z);
  turf.receiveShadow = true;
  group.add(createSurround(), turf, ...[-1, 1].map(createGoalPost));
  return group;
}

function createSurround(): Mesh {
  const { x: [west, east], z: [north, south], y, color } = SURROUND;
  const surround = new Mesh(new PlaneGeometry(east - west, south - north).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color, roughness: 0.95 }));
  surround.position.set((west + east) / 2, y, (north + south) / 2);
  surround.receiveShadow = true;
  return surround;
}

function paintField(random: Random): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((SIZE.wide + 2 * BORDER) * PIXELS);
  canvas.height = Math.round((SIZE.long + 2 * BORDER) * PIXELS);
  const brush = requirePresent(canvas.getContext("2d"), "football field canvas");
  brush.scale(PIXELS, PIXELS);
  brush.fillStyle = COLORS.around;
  brush.fillRect(0, 0, SIZE.wide + 2 * BORDER, SIZE.long + 2 * BORDER);
  brush.translate(BORDER, BORDER);
  paintBorder(brush);
  for (let strip = 0; strip < 24; strip++) {
    brush.fillStyle = COLORS.turf[strip % 2] ?? COLORS.turf[0];
    brush.fillRect(0, strip * 5 * YARD, SIZE.wide, 5 * YARD);
  }
  paintSpeckles(brush, random);
  paintLines(brush);
  paintNumbers(brush);
  for (const [word, from, turn] of [["IOWA", 0, 0], ["HAWKEYES", 110 * YARD, Math.PI]] as const) paintEndZone(brush, { word, from, turn });
  return canvas;
}

function paintBorder(brush: CanvasRenderingContext2D): void {
  const { wide, long } = SIZE;
  brush.fillStyle = COLORS.line;
  brush.fillRect(-WHITE_BORDER, -WHITE_BORDER, wide + 2 * WHITE_BORDER, long + 2 * WHITE_BORDER);
  for (let along = -DASH.away; along < long + DASH.away; along += DASH.step) for (const across of [-DASH.away, wide + DASH.away]) brush.fillRect(across - 0.05, along, 0.1, DASH.long);
  for (let across = -DASH.away; across < wide + DASH.away; across += DASH.step) for (const along of [-DASH.away, long + DASH.away]) brush.fillRect(across, along - 0.05, DASH.long, 0.1);
  brush.fillStyle = COLORS.letters;
  for (const across of [-WHITE_BORDER - COACH_STRIP.wide, wide + WHITE_BORDER]) brush.fillRect(across, COACH_STRIP.from, COACH_STRIP.wide, COACH_STRIP.to - COACH_STRIP.from);
}

function paintSpeckles(brush: CanvasRenderingContext2D, random: Random): void {
  for (let speck = 0; speck < 60000; speck++) {
    brush.fillStyle = random() < 0.5 ? "rgba(12,30,12,0.22)" : "rgba(170,200,140,0.13)";
    brush.fillRect(random() * SIZE.wide, random() * SIZE.long, 0.08, 0.08);
  }
}

function paintLines(brush: CanvasRenderingContext2D): void {
  brush.fillStyle = COLORS.line;
  for (let yard = 0; yard <= 100; yard++) {
    const along = (10 + yard) * YARD - LINE / 2;
    if (yard % 5 === 0) brush.fillRect(0, along, SIZE.wide, LINE);
    else for (const across of [0.3, HASH_FROM_SIDE, SIZE.wide - HASH_FROM_SIDE - 0.6, SIZE.wide - 0.9]) brush.fillRect(across, along, 0.6, LINE);
  }
}

function paintNumbers(brush: CanvasRenderingContext2D): void {
  brush.fillStyle = COLORS.line;
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  brush.font = "700 2px Rockwell, 'Roboto Slab', serif";
  for (let yard = 10; yard <= 90; yard += 10) {
    for (const [across, turn] of [[NUMBERS_FROM_SIDE, Math.PI / 2], [SIZE.wide - NUMBERS_FROM_SIDE, -Math.PI / 2]] as const) {
      brush.save();
      brush.translate(across, (10 + yard) * YARD);
      brush.rotate(turn);
      [...String(Math.min(yard, 100 - yard))].forEach((digit, index) => brush.fillText(digit, index === 0 ? -0.95 : 0.95, 0));
      brush.restore();
    }
  }
}

type EndZone = Readonly<{ word: string; from: number; turn: number }>;

function paintEndZone(brush: CanvasRenderingContext2D, { word, from, turn }: EndZone): void {
  brush.fillStyle = COLORS.endZone;
  brush.fillRect(0, from, SIZE.wide, 10 * YARD);
  brush.save();
  brush.translate(SIZE.wide / 2, from + 5 * YARD);
  brush.rotate(turn);
  brush.fillStyle = COLORS.letters;
  brush.font = "900 7px Rockwell, 'Roboto Slab', serif";
  brush.fillText(word, 0, 0.3, SIZE.wide * 0.88);
  brush.restore();
}

function createGoalPost(end: number): Group {
  const post = new Group();
  const paint = new MeshStandardMaterial({ color: 0xf2c41d, roughness: 0.5 });
  const { wide, bar, top, thick, back } = POST;
  const bars = [
    [thick, bar, thick, 0, bar / 2, end * back], [thick, thick, back, 0, bar, (end * back) / 2], [wide, thick, thick, 0, bar, 0],
    [thick, top - bar, thick, -wide / 2, (top + bar) / 2, 0], [thick, top - bar, thick, wide / 2, (top + bar) / 2, 0],
  ] as const;
  for (const [width, height, depth, x, y, z] of bars) {
    const mesh = new Mesh(new BoxGeometry(width, height, depth).translate(x, y, z), paint);
    mesh.castShadow = true;
    post.add(mesh);
  }
  post.position.set(CENTER.x, CENTER.y, CENTER.z + (end * SIZE.long) / 2);
  return post;
}
