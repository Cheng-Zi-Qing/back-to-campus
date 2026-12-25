const LEAST_FINE_DETAIL = 1;
const NEIGHBOURS = [-1, 0, 1];

export function fineDetail(levels, columns) {
  const rows = levels.length / columns;
  const apart = [];
  for (let row = 1; row < rows - 1; row++) {
    for (let column = 1; column < columns - 1; column++) {
      const around = NEIGHBOURS.flatMap((down) => NEIGHBOURS.map((across) => levels[(row + down) * columns + column + across]));
      apart.push(levels[row * columns + column] - around.reduce((sum, level) => sum + level, 0) / around.length);
    }
  }
  const mean = apart.reduce((sum, value) => sum + value, 0) / apart.length;
  return Math.sqrt(apart.reduce((sum, value) => sum + (value - mean) ** 2, 0) / apart.length);
}

export function closeUpFaults(grounds) {
  return grounds
    .filter(({ fine }) => fine < LEAST_FINE_DETAIL)
    .map(({ name, fine }) => `${name}: looks like a stretched picture from standing height, grain of ${fine.toFixed(2)} levels between neighbouring pixels, at least ${LEAST_FINE_DETAIL}`);
}
