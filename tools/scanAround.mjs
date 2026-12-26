const REACH = 4;
const BELOW = 10;
const ABOVE = 4;

export function scanAround(schoolId, { x, y, z }) {
  const box = [x - REACH, z - REACH, x + REACH, z + REACH].map(Math.round).join(",");
  return `pnpm scan:slice ${schoolId} ${box} ${Math.floor(y - BELOW)},${Math.ceil(y + ABOVE)} 1`;
}

const listed = (numbers) => numbers.map((number) => number.toFixed(1)).join(",");

export function picturesOf(schoolId, faults, far) {
  const sights = faults.map(({ x, y, z, view: [east, up, south] }, index) => `"p${index + 1}=${listed([x + east * far, y + up * far, z + south * far])}@${listed([x, y, z])}"`);
  return `pnpm sights ${schoolId} <folder> ${sights.join(" ")}`;
}
