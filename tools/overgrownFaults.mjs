export const OVERGROWN = { least: 0.02, bladeHeight: 0.055, smallestArea: 6 };

export function overgrownFloors({ gaps, lawn, columns, west, north, cellMeters }) {
  const isThrough = (cell) => lawn[cell] === true && gaps[cell] >= OVERGROWN.least && gaps[cell] <= OVERGROWN.bladeHeight;
  const seen = new Set();
  const patchFrom = (start) => {
    const [cells, waiting] = [[], [start]];
    seen.add(start);
    while (waiting.length > 0) {
      const cell = waiting.pop();
      cells.push(cell);
      const column = cell % columns;
      const beside = [cell - columns, cell + columns, ...(column > 0 ? [cell - 1] : []), ...(column < columns - 1 ? [cell + 1] : [])];
      for (const next of beside.filter((spot) => !seen.has(spot) && isThrough(spot))) {
        seen.add(next);
        waiting.push(next);
      }
    }
    return cells;
  };
  return gaps.flatMap((_, start) => {
    if (seen.has(start) || !isThrough(start)) return [];
    const cells = patchFrom(start).toSorted((a, b) => a - b);
    const area = cells.length * cellMeters ** 2;
    if (area < OVERGROWN.smallestArea) return [];
    const middle = cells[Math.floor(cells.length / 2)];
    const [across, down] = [cells.map((cell) => cell % columns), cells.map((cell) => Math.floor(cell / columns))];
    const reach = (from, places) => [from + Math.min(...places) * cellMeters, from + (Math.max(...places) + 1) * cellMeters];
    return [{ span: { x: reach(west, across), z: reach(north, down) }, x: west + ((middle % columns) + 0.5) * cellMeters, z: north + (Math.floor(middle / columns) + 0.5) * cellMeters, area }];
  });
}

export const describeOvergrown = ({ x, z, area, span }) => `grass comes through a floor at ${x.toFixed(0)},${z.toFixed(0)}: ${area.toFixed(0)} m2 within x ${span.x.join(" to ")}, z ${span.z.join(" to ")}`;
