const SAME_SPOT_METERS = 1.5;
const DROP_METERS = 0.5;
const SAME_LEVEL_METERS = 0.3;
const AROUND = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4).map((turn) => [Math.cos(turn) * SAME_SPOT_METERS, Math.sin(turn) * SAME_SPOT_METERS]);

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

function levelFaults(drawn, seen, footAt) {
  return drawn.flatMap((lamp) => {
    const answer = seen.filter(({ x, z }) => Math.hypot(x - lamp.x, z - lamp.z) <= SAME_SPOT_METERS)[0];
    const foot = footAt(lamp.x, lamp.z);
    if (answer?.level !== undefined) return Math.abs(foot - answer.level) > SAME_LEVEL_METERS ? [`the lamp at ${nameOf(lamp)} has its foot at ${Number(foot.toFixed(2))} and was seen at ${answer.level}`] : [];
    const isBesideDrop = AROUND.some(([east, south]) => Math.abs(footAt(lamp.x + east, lamp.z + south) - foot) > DROP_METERS);
    return isBesideDrop ? [`the lamp at ${nameOf(lamp)} stands beside a drop: look which side it is on and give the case a level`] : [];
  });
}

export function lampFaults({ drawn, cases, walks, footAt = () => 0 }) {
  const seen = cases.flatMap(({ name, lamps, level }) => lamps.map(([x, z]) => ({ name, x, z, level })));
  const paired = pairUp(drawn, seen);
  return [
    ...drawn.filter((lamp) => !paired.has(lamp)).map((lamp) => `the lamp at ${nameOf(lamp)} has no photo behind it`),
    ...seen.filter((answer) => !paired.has(answer)).map((answer) => `${answer.name}: a lamp was seen at ${nameOf(answer)} and none is drawn there`),
    ...drawn.filter((lamp) => isInTheWay(lamp, walks)).map((lamp) => `the lamp at ${nameOf(lamp)} stands on a walk, in the way`),
    ...levelFaults(drawn, seen, footAt),
  ];
}
