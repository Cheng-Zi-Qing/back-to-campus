const SIGNS = { "too high": "+", "too low": "-", equal: ".", unknown: " " };
const SCAN_ROW = /^\s*-?\d+\.\d(?:\s+(?:-?\d+\.\d|-))+\s*$/;

export function scanTable(answer) {
  const [, table = ""] = answer.split(/z \\ x.*\n/);
  const [heights] = table.split(/^west and east/m);
  return heights.split("\n").filter((line) => SCAN_ROW.test(line)).map((line) => line.trim().split(/\s+/).slice(1).map((word) => (word === "-" ? undefined : Number(word))));
}

const planeAt = ([a, b, c], x, z) => {
  const whole = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (whole === 0) return undefined;
  const first = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / whole;
  const second = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / whole;
  const third = 1 - first - second;
  return first < 0 || second < 0 || third < 0 ? undefined : first * a.y + second * b.y + third * c.y;
};

function trianglesOf(geometry) {
  const position = geometry.getAttribute("position");
  const order = geometry.getIndex();
  const count = order === null ? position.count : order.count;
  const corner = (index) => {
    const vertex = order === null ? index : order.getX(index);
    return { x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) };
  };
  return Array.from({ length: count / 3 }, (_, index) => [corner(index * 3), corner(index * 3 + 1), corner(index * 3 + 2)]);
}

const cellsAcross = (values, start, step, count) => {
  const first = Math.max(0, Math.ceil((Math.min(...values) - start) / step - 0.5));
  const last = Math.min(count - 1, Math.floor((Math.max(...values) - start) / step - 0.5));
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);
};

export function topHeights(geometries, { west, north, east, south, step }) {
  const [columns, rows] = [Math.round((east - west) / step), Math.round((south - north) / step)];
  const heights = Array.from({ length: rows }, () => Array(columns).fill(undefined));
  for (const triangle of geometries.flatMap(trianglesOf)) {
    const across = cellsAcross(triangle.map(({ x }) => x), west, step, columns);
    for (const row of cellsAcross(triangle.map(({ z }) => z), north, step, rows)) {
      for (const column of across) {
        const height = planeAt(triangle, west + (column + 0.5) * step, north + (row + 0.5) * step);
        if (height !== undefined && !(heights[row][column] >= height)) heights[row][column] = height;
      }
    }
  }
  return heights;
}

export const onGround = (heights, { west, north, step }, groundAt) => heights.map((row, z) => row.map((height, x) => height ?? groundAt(west + (x + 0.5) * step, north + (z + 0.5) * step)));

export const gridOf = (scanned, modelled, tolerance) => scanned.map((row, z) => row.map((scan, x) => {
  const ours = modelled[z]?.[x];
  if (scan === undefined || ours === undefined) return { kind: "unknown" };
  return { kind: ours - scan > tolerance ? "too high" : scan - ours > tolerance ? "too low" : "equal", scan, ours };
}));

export const pictureOf = (cells) => cells.map((row) => row.map(({ kind }) => SIGNS[kind]).join(""));

const middleOf = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const NEXT_TO = [[0, 1], [0, -1], [1, 0], [-1, 0]];

const isFilled = (cells, kind, z, x) => [-1, 0, 1].every((down) => [-1, 0, 1].every((right) => cells[z + down]?.[x + right]?.kind === kind));

export function patchesOf(cells, { west, north, step }) {
  const seen = new Set();
  const spread = (start, kind) => {
    const found = [];
    const waiting = [start];
    while (waiting.length > 0) {
      const [z, x] = waiting.pop();
      if (seen.has(`${z},${x}`) || cells[z]?.[x]?.kind !== kind) continue;
      seen.add(`${z},${x}`);
      found.push({ z, x, ...cells[z][x] });
      waiting.push(...NEXT_TO.map(([down, right]) => [z + down, x + right]));
    }
    return found;
  };
  const range = (values, start) => [start + Math.min(...values) * step, start + (Math.max(...values) + 1) * step];
  return cells.flatMap((row, z) => row.flatMap(({ kind }, x) => {
    const found = kind === "too high" || kind === "too low" ? spread([z, x], kind) : [];
    if (found.length === 0) return [];
    return [{ kind, cells: found.length, area: found.length * step * step, scanned: middleOf(found.map(({ scan }) => scan)), modelled: middleOf(found.map(({ ours }) => ours)), isThin: !found.some((cell) => isFilled(cells, kind, cell.z, cell.x)), x: range(found.map((cell) => cell.x), west), z: range(found.map((cell) => cell.z), north) }];
  })).toSorted((a, b) => b.area - a.area);
}
