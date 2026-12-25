const SAME_SPOT_METERS = 1.5;

function distanceToSegment([x, z], [[fromX, fromZ], [toX, toZ]]) {
  const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
  const share = Math.min(1, Math.max(0, ((x - fromX) * alongX + (z - fromZ) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
  return Math.hypot(x - fromX - share * alongX, z - fromZ - share * alongZ);
}

const isPlazaEdge = ({ kind, points }) => kind === "pedestrian" && points[0].join() === points.at(-1).join();

const isInTheWay = ({ x, z }, walks) =>
  walks.filter((walk) => !isPlazaEdge(walk)).some(({ points, width }) => points.slice(1).some((to, index) => distanceToSegment([x, z], [points[index], to]) < width / 2));

const nameOf = ({ x, z }) => `${Number(x.toFixed(1))},${Number(z.toFixed(1))}`;

function pairUp(drawn, seen) {
  const near = seen.flatMap((answer) => drawn.map((lamp) => ({ answer, lamp, apart: Math.hypot(answer.x - lamp.x, answer.z - lamp.z) })))
    .filter(({ apart }) => apart <= SAME_SPOT_METERS).toSorted((one, other) => one.apart - other.apart);
  const taken = new Set();
  for (const { answer, lamp } of near) {
    if (taken.has(answer) || taken.has(lamp)) continue;
    taken.add(answer).add(lamp);
  }
  return taken;
}

export function lampFaults({ drawn, cases, walks }) {
  const seen = cases.flatMap(({ name, lamps }) => lamps.map(([x, z]) => ({ name, x, z })));
  const paired = pairUp(drawn, seen);
  return [
    ...drawn.filter((lamp) => !paired.has(lamp)).map((lamp) => `the lamp at ${nameOf(lamp)} has no photo behind it`),
    ...seen.filter((answer) => !paired.has(answer)).map((answer) => `${answer.name}: a lamp was seen at ${nameOf(answer)} and none is drawn there`),
    ...drawn.filter((lamp) => isInTheWay(lamp, walks)).map((lamp) => `the lamp at ${nameOf(lamp)} stands on a walk, in the way`),
  ];
}
