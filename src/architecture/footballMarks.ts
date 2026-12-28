import type { Area, CourtMark, CourtSize, Fill, Stroke, Word } from "./courtMarks";

export const YARD = 0.9144;
export const FOOTBALL = {
  wide: (160 / 3) * YARD, endZone: 10 * YARD, line: 0.1, goalLine: 0.2, hash: 0.61, hashFromSide: 20 * YARD, tickFromSide: 0.1,
  numbers: { fromSide: 8 * YARD, wide: 1.22, high: 1.83, gap: 0.62 }, arrow: { base: 0.46, long: 0.91, aside: 0.15, belowTop: 0.15 }, drillFromSide: 5 * YARD, drillLine: 0.08,
} as const;
const WHOLE_FIELD = 100;
const STRIPE_YARDS = 5;
const NUMBER_YARDS = 10;

export type EndWord = Readonly<{ text: string; wide: number; high: number; across: number }>;
export type FootballInks = Readonly<{ line: string; endZone: string; letters: string; drill: string }>;
export type FootballPlan = Readonly<{ playYards: number; border: number; slant: number; inks: FootballInks; startWord?: EndWord; farWord?: EndWord }>;

export const footballSize = ({ playYards, border }: Pick<FootballPlan, "playYards" | "border">): CourtSize => ({ long: playYards * YARD + 2 * FOOTBALL.endZone + 2 * border, wide: FOOTBALL.wide + 2 * border });

export function footballMarks(plan: FootballPlan): readonly CourtMark[] {
  return [...yardLines(plan), ...numbers(plan), ...drillLines(plan), ...endZones(plan), ...border(plan), ...endWords(plan)];
}

const halfPlay = ({ playYards }: FootballPlan): number => (playYards * YARD) / 2;
const halfWide = FOOTBALL.wide / 2;
const alongOf = (plan: FootballPlan, yard: number): number => yard * YARD - halfPlay(plan);

function yardLines(plan: FootballPlan): readonly Stroke[] {
  const { playYards, inks: { line: ink } } = plan;
  const { line, hash, hashFromSide, tickFromSide } = FOOTBALL;
  const short = [-1, 1].flatMap((side) => [tickFromSide, hashFromSide - hash].map((from) => [side * (halfWide - from - hash), side * (halfWide - from)] as const));
  return Array.from({ length: playYards - 1 }, (_, index) => index + 1).flatMap((yard) => {
    const along = alongOf(plan, yard);
    const spans = yard % STRIPE_YARDS === 0 ? [[-halfWide, halfWide] as const] : short;
    return spans.map(([from, to]): Stroke => ({ kind: "stroke", ink, path: [[along, from], [along, to]], wide: line }));
  });
}

function numbers(plan: FootballPlan): readonly CourtMark[] {
  const { playYards, inks: { line: ink } } = plan;
  const { fromSide, wide, high, gap } = FOOTBALL.numbers;
  const yards = Array.from({ length: Math.floor(playYards / NUMBER_YARDS) }, (_, index) => (index + 1) * NUMBER_YARDS).filter((yard) => yard < WHOLE_FIELD);
  return yards.flatMap((yard) => [-1, 1].flatMap((side) => {
    const across = side * (halfWide - fromSide);
    const digits = [...String(Math.min(yard, WHOLE_FIELD - yard))].map((text, index): Word => ({
      kind: "word", ink, text, at: [alongOf(plan, yard) + side * (index === 0 ? -1 : 1) * ((gap + wide) / 2), across], turn: side < 0 ? Math.PI : 0, size: { wide, high }, slant: 0,
    }));
    return yard * 2 === WHOLE_FIELD ? digits : [...digits, arrow(plan, yard, side)];
  }));
}

function arrow(plan: FootballPlan, yard: number, side: number): Fill {
  const { base, long, aside, belowTop } = FOOTBALL.arrow;
  const { fromSide, wide, high, gap } = FOOTBALL.numbers;
  const goal = yard * 2 < WHOLE_FIELD ? -1 : 1;
  const foot = alongOf(plan, yard) + goal * (gap / 2 + wide + aside);
  const middle = side * (halfWide - fromSide - high / 2 + belowTop + base / 2);
  return { kind: "fill", ink: plan.inks.line, outline: [[foot, middle - base / 2], [foot + goal * long, middle], [foot, middle + base / 2]] };
}

const drillLines = (plan: FootballPlan): readonly Stroke[] => [-1, 1].map((side) => {
  const across = side * (halfWide - FOOTBALL.drillFromSide);
  return { kind: "stroke", ink: plan.inks.drill, path: [[-halfPlay(plan), across], [halfPlay(plan), across]], wide: FOOTBALL.drillLine };
});

function endZones(plan: FootballPlan): readonly CourtMark[] {
  const goal = halfPlay(plan);
  return [-1, 1].flatMap((end): readonly CourtMark[] => {
    const [near, far] = [end * goal, end * (goal + FOOTBALL.endZone)];
    return [
      { kind: "area", ink: plan.inks.endZone, along: [Math.min(near, far), Math.max(near, far)], across: [-halfWide, halfWide] },
      { kind: "stroke", ink: plan.inks.line, path: [[near, -halfWide], [near, halfWide]], wide: FOOTBALL.goalLine },
    ];
  });
}

function border({ playYards, border: wide, inks: { line: ink } }: FootballPlan): readonly Area[] {
  const inner = (playYards * YARD) / 2 + FOOTBALL.endZone;
  const [outer, side] = [inner + wide, halfWide + wide];
  return [
    { kind: "area", ink, along: [-outer, outer], across: [-side, -halfWide] }, { kind: "area", ink, along: [-outer, outer], across: [halfWide, side] },
    { kind: "area", ink, along: [-outer, -inner], across: [-side, side] }, { kind: "area", ink, along: [inner, outer], across: [-side, side] },
  ];
}

const endWords = (plan: FootballPlan): readonly Word[] => ([[plan.startWord, -1], [plan.farWord, 1]] as const).flatMap(([word, end]): readonly Word[] =>
  word === undefined ? [] : [{ kind: "word", ink: plan.inks.letters, text: word.text, at: [end * (halfPlay(plan) + FOOTBALL.endZone / 2), word.across], turn: (end * Math.PI) / 2, size: { wide: word.wide, high: word.high }, slant: plan.slant }]);
