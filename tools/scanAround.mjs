const REACH = 4;
const BELOW = 10;
const ABOVE = 4;

export function scanAround(schoolId, { x, y, z }) {
  const box = [x - REACH, z - REACH, x + REACH, z + REACH].map(Math.round).join(",");
  return `pnpm scan:slice ${schoolId} ${box} ${Math.floor(y - BELOW)},${Math.ceil(y + ABOVE)} 1`;
}
