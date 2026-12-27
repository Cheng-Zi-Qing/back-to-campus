const WIDTH = 7;
const NOTABLE_METERS = 0.3;

export function readBox(corners) {
  const numbers = corners.split(",").map(Number);
  const [west, north, east, south] = numbers;
  if (numbers.length !== 4 || numbers.some(Number.isNaN) || west >= east || north >= south) throw new Error(`"${corners}" is not a box: west,north,east,south`);
  return { west, north, east, south };
}

const steps = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);

export function heightTable({ box, step, drawnAt, mapAt }) {
  const columns = steps(box.west, box.east, step);
  const cell = (x, z) => {
    const drawn = drawnAt(x, z);
    return `${drawn.toFixed(1)}${Math.abs(drawn - mapAt(x, z)) > NOTABLE_METERS ? "!" : " "}`.padStart(WIDTH);
  };
  return [
    " ".repeat(WIDTH) + columns.map((x) => `${x} `.padStart(WIDTH)).join(""),
    ...steps(box.north, box.south, step).map((z) => String(z).padStart(WIDTH) + columns.map((x) => cell(x, z)).join("")),
  ];
}
