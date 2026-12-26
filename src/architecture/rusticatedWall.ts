import { ExtrudeGeometry, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type RusticOpening = Readonly<{ x: number; width: number; isBlind?: boolean; clear?: number }>;
export type Rustication = Readonly<{ from: number; to: number; bottom: number; head: number; top: number; pitch: number; stone: FacadeMaterial; openings: readonly RusticOpening[] }>;
type Spot = readonly [along: number, height: number];
export type RusticBlock = Readonly<{ outline: readonly Spot[]; isKey: boolean }>;
type Span = Readonly<{ left: number; right: number }>;
type Fan = Span & Readonly<{ x: number; half: number }>;

const JOINT = 0.035;
const OUT = { block: 0.07, key: 0.12 } as const;
const SPLAY = 0.2;
const KEY = { foot: 0.25, top: 0.32 } as const;
const WEDGE = { share: 0.6, least: 1.4 } as const;

const spansBetween = ({ from, to }: Pick<Rustication, "from" | "to">, openings: readonly RusticOpening[]): readonly Span[] => {
  const sorted = openings.toSorted((a, b) => a.x - b.x);
  const starts = [from, ...sorted.map(({ x, width }) => x + width / 2)];
  const ends = [...sorted.map(({ x, width }) => x - width / 2), to];
  return starts.map((left, index) => ({ left, right: ends[index] ?? to })).filter(({ left, right }) => right - left > JOINT);
};

const plain = (outline: readonly Spot[]): RusticBlock => ({ outline, isKey: false });
const slab = ({ left, right }: Span, low: number, high: number): RusticBlock => plain([[left, low], [right, low], [right, high], [left, high]]);

function fansOf({ from, to, openings }: Rustication): readonly Fan[] {
  const arched = openings.filter(({ isBlind = false }) => !isBlind).toSorted((a, b) => a.x - b.x);
  const middles = arched.slice(1).map((right, index) => {
    const left = arched[index] ?? right;
    return (left.x + left.width / 2 + right.x - right.width / 2) / 2;
  });
  return arched.map(({ x, width }, index) => ({ x, half: width / 2, left: middles[index - 1] ?? from, right: middles[index] ?? to }));
}

function fanBlocks({ x, half, left, right }: Fan, { head, top, pitch }: Rustication): readonly RusticBlock[] {
  const [shoulder, gap] = [head + pitch, JOINT / 2];
  const isNarrow = 2 * half < WEDGE.least;
  const keyFoot = Math.min(KEY.foot, half * 0.6);
  const keyTop = keyFoot + KEY.top - KEY.foot;
  const [wedgeFoot, wedgeTop] = isNarrow ? [keyFoot, keyTop] : [half * WEDGE.share, half * WEDGE.share + SPLAY];
  const sided = [-1, 1].flatMap((side): readonly RusticBlock[] => {
    const reach = (side < 0 ? x - left : right - x) - gap;
    const splayed = Math.min(half + SPLAY, reach);
    const at = (aside: number, height: number): Spot => [x + side * aside, height];
    const outer = plain([at(wedgeFoot + gap, head), at(half, head), at(splayed, shoulder), at(reach, shoulder), at(reach, top), at(wedgeTop + gap, top)]);
    const inner = plain([at(keyFoot + gap, head), at(wedgeFoot - gap, head), at(wedgeTop - gap, top), at(keyTop + gap, top)]);
    return isNarrow ? [outer] : [outer, inner];
  });
  return [{ outline: [[x - keyFoot, head], [x + keyFoot, head], [x + keyTop, top], [x - keyTop, top]], isKey: true }, ...sided];
}

function shoulderBlocks(wall: Rustication, fans: readonly Fan[]): readonly RusticBlock[] {
  const { from, to, head, pitch } = wall;
  const high = head + pitch - JOINT;
  const lean = (SPLAY * (pitch - JOINT)) / pitch;
  return spansBetween({ from, to }, fans.map(({ x, half }) => ({ x, width: 2 * half + 2 * JOINT }))).flatMap(({ left, right }): readonly RusticBlock[] => {
    const [leftTop, rightTop] = [left > from ? left + lean : left, right < to ? right - lean : right];
    const middle = (left + right) / 2;
    return [plain([[left, head], [right, head], [Math.max(rightTop, middle), high], [Math.min(leftTop, middle), high]])];
  });
}

export function rusticBlocks(wall: Rustication): readonly RusticBlock[] {
  const { from, to, bottom, head, top, pitch, openings } = wall;
  const courses = Math.max(1, Math.round((head - bottom) / pitch));
  const high = (head - bottom) / courses;
  const below = Array.from({ length: courses }, (_, course) => bottom + course * high).flatMap((low) => spansBetween({ from, to }, openings.map(({ x, width, clear = width }) => ({ x, width: clear }))).map((span) => slab(span, low, low + high - JOINT)));
  const fans = fansOf(wall);
  const above = fans.length === 0 ? [slab({ left: from, right: to }, head + pitch, top)] : fans.flatMap((fan) => fanBlocks(fan, wall));
  return [...below, ...shoulderBlocks(wall, fans), ...above];
}

export function addRustication(kit: Kit, frame: FacadeFrame, wall: Rustication): void {
  for (const { outline, isKey } of rusticBlocks(wall)) {
    const face = new Shape();
    outline.forEach(([x, y], index) => (index === 0 ? face.moveTo(x, y) : face.lineTo(x, y)));
    kit.add(wall.stone, new ExtrudeGeometry(face, { depth: isKey ? OUT.key : OUT.block, bevelEnabled: false }), placedIn(frame, 0, 0, 0));
  }
}
