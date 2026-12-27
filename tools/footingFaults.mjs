export const NOTHING_DRAWN = -999;
export const FOOTING = { least: 0.08, most: 0.6, smallestArea: 30, evenWithin: 0.05 };

const isWrong = (gap) => Math.abs(gap) > FOOTING.least && Math.abs(gap) < FOOTING.most;

function patchFrom(start, { gaps, columns, seen }) {
  const cells = [];
  const waiting = [start];
  seen.add(start);
  while (waiting.length > 0) {
    const cell = waiting.pop();
    cells.push(cell);
    const column = cell % columns;
    const beside = [cell - columns, cell + columns, ...(column > 0 ? [cell - 1] : []), ...(column < columns - 1 ? [cell + 1] : [])];
    for (const next of beside) {
      const gap = gaps[next];
      if (gap === undefined || seen.has(next) || !isWrong(gap) || Math.abs(gap - gaps[cell]) > FOOTING.evenWithin) continue;
      seen.add(next);
      waiting.push(next);
    }
  }
  return cells;
}

export function wrongFootings({ gaps, columns, west, north, cellMeters }) {
  const seen = new Set();
  return gaps.flatMap((gap, start) => {
    if (seen.has(start) || !isWrong(gap)) return [];
    const cells = patchFrom(start, { gaps, columns, seen });
    const area = cells.length * cellMeters ** 2;
    if (area < FOOTING.smallestArea) return [];
    const spots = cells.map((cell) => ({ x: west + ((cell % columns) + 0.5) * cellMeters, z: north + (Math.floor(cell / columns) + 0.5) * cellMeters, gap: gaps[cell] }));
    const { x, z } = spots[Math.floor(spots.length / 2)];
    return [{ x, z, area, gap: middleOf(spots.map((spot) => spot.gap)), spots }];
  });
}

const TRIED = 15;
const middleOf = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

export function stoodOn(fault, gapAt) {
  const every = Math.max(1, Math.floor(fault.spots.length / TRIED));
  const gap = middleOf(fault.spots.filter((_, index) => index % every === 0).map(gapAt));
  return isWrong(gap) ? [{ ...fault, gap }] : [];
}

export const describeFooting = ({ x, z, area, gap }) => `${gap > 0 ? "feet sink into" : "feet hang above"} what is drawn at ${x.toFixed(0)},${z.toFixed(0)}: ${Math.abs(gap * 100).toFixed(0)} cm over ${area.toFixed(0)} m2`;
