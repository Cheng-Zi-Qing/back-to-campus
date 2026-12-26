const LEVEL = 0;
const USUAL_FOV = 55;
const LEAST_NUMBERS = 4;
const SPOT = /^([\w-]+)=([-\d.,]+)$/;

export function sightOf(words) {
  const [, name, listed] = SPOT.exec(words) ?? [];
  const parts = listed?.split(",") ?? [];
  const numbers = parts.map(Number);
  if (numbers.length < LEAST_NUMBERS || parts.includes("") || !numbers.every(Number.isFinite)) throw new Error(`cannot read "${words}"; write name=x,y,z,compass[,pitch[,width of view]] in meters and degrees`);
  const [x, y, z, compass, pitch = LEVEL, fov = USUAL_FOV] = numbers;
  return { name, eye: [x, y, z], compass, pitch, fov };
}
