import type { MapSummary } from "../mapPackage";

type PlanPoint = readonly [number, number];
export type Carriageway = Pick<MapSummary["lines"][number], "kind" | "width" | "oneway"> & Readonly<{ points: readonly PlanPoint[] }>;
type Stretch = Readonly<{ from: PlanPoint; to: PlanPoint; length: number }>;

const STREET_KINDS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary", "unclassified", "residential", "primary_link", "secondary_link", "tertiary_link"]);
const OPPOSITE = -0.95;
const LONGEST_LOOK = 25;
const SAMPLE = 5;
const MOSTLY = 0.5;
const SHARED_CENTRE_LINE = 1.5;

const stretchesOf = ({ points }: Carriageway): readonly Stretch[] =>
  points.slice(1).flatMap((to, index) => {
    const from = points[index];
    if (from === undefined) return [];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return length > 0 ? [{ from, to, length }] : [];
  });

const samplesOf = (stretch: Stretch): readonly PlanPoint[] => {
  const count = Math.ceil(stretch.length / SAMPLE);
  return Array.from({ length: count }, (_, index) => {
    const share = (index + 0.5) / count;
    return [stretch.from[0] + (stretch.to[0] - stretch.from[0]) * share, stretch.from[1] + (stretch.to[1] - stretch.from[1]) * share] as const;
  });
};

const cosineOf = (a: Stretch, b: Stretch): number =>
  ((a.to[0] - a.from[0]) * (b.to[0] - b.from[0]) + (a.to[1] - a.from[1]) * (b.to[1] - b.from[1])) / (a.length * b.length);

function gapTo([x, z]: PlanPoint, { from, to, length }: Stretch): number {
  const share = ((x - from[0]) * (to[0] - from[0]) + (z - from[1]) * (to[1] - from[1])) / length ** 2;
  const nearest = Math.max(0, Math.min(1, share));
  return Math.hypot(x - from[0] - (to[0] - from[0]) * nearest, z - from[1] - (to[1] - from[1]) * nearest);
}

export type Overlap = Readonly<{ kind: string; at: PlanPoint; share: number }>;

export function overlappingCarriageways(lines: readonly Carriageway[]): readonly Overlap[] {
  const oneWays = lines.filter(({ kind, oneway }) => oneway && STREET_KINDS.has(kind)).map((line) => ({ line, stretches: stretchesOf(line) }));
  return oneWays.flatMap(({ line, stretches }) => {
    const samples = stretches.flatMap((stretch) => samplesOf(stretch).map((point) => ({ point, stretch })));
    const covered = samples.filter(({ point, stretch }) =>
      oneWays.some((other) => other.line !== line && other.stretches.some((facing) => cosineOf(stretch, facing) < OPPOSITE && gapTo(point, facing) < Math.min(LONGEST_LOOK, (line.width + other.line.width) / 2 - SHARED_CENTRE_LINE))),
    );
    const middle = samples[Math.floor(samples.length / 2)];
    const share = covered.length / samples.length;
    return middle !== undefined && share > MOSTLY ? [{ kind: line.kind, at: middle.point, share }] : [];
  });
}
