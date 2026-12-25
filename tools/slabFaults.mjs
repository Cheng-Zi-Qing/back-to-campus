const RIGHT_ANGLE = Math.PI / 2;
const DEGREE = Math.PI / 180;
const REAL_TURN = 10 * DEGREE;
const SAME_DIRECTION = 1 * DEGREE;
const STRAY = 5 * DEGREE;
const MEETS = 0.06;
const BLOCK_METERS = 40;
const WORST_SHOWN = 8;
const MOST_BROKEN_PER_100 = 2;
const MOST_STRAY_SHARE = 0.03;

export function offSquare(one, other) {
  const turned = (((one - other) % RIGHT_ANGLE) + RIGHT_ANGLE) % RIGHT_ANGLE;
  return Math.min(turned, RIGHT_ANGLE - turned);
}

const jointShare = ({ angle, slab, phase }, [x, z]) => (z * Math.cos(angle) - x * Math.sin(angle) + phase) / slab;

const isParallel = (one, other) => Math.abs(Math.cos(one.angle - other.angle)) > Math.SQRT1_2;

function meets(one, other, spot) {
  if (one.angle === other.angle && one.phase === other.phase && one.slab === other.slab) return true;
  if (offSquare(one.angle, other.angle) > SAME_DIRECTION || !isParallel(one, other)) return false;
  const gap = jointShare(one, spot) - jointShare(other, spot);
  return Math.abs(gap - Math.round(gap)) <= MEETS;
}

export function brokenJoints({ area, columns, rows, paved, layAt }) {
  const count = { paving: 0, broken: 0, turns: 0 };
  const blocks = new Map();
  const middle = (column, row) => [area.west + column + 0.5, area.north + row + 0.5];
  const lookBetween = ([column, row], [stepX, stepZ]) => {
    if (column < stepX || row < stepZ || !paved[(row - stepZ) * columns + column - stepX]) return;
    const [x, z] = middle(column, row);
    const [here, there] = [layAt([x, z]), layAt([x - stepX, z - stepZ])];
    const spot = [x - stepX / 2, z - stepZ / 2];
    if (meets(here, there, spot)) return;
    if (offSquare(here.angle, there.angle) > REAL_TURN) return void count.turns++;
    count.broken++;
    const block = spot.map((place) => (Math.floor(place / BLOCK_METERS) + 0.5) * BLOCK_METERS).join();
    blocks.set(block, (blocks.get(block) ?? 0) + 1);
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (!paved[row * columns + column]) continue;
      count.paving++;
      lookBetween([column, row], [1, 0]);
      lookBetween([column, row], [0, 1]);
    }
  }
  const worst = [...blocks].toSorted(([, one], [, other]) => other - one).slice(0, WORST_SHOWN).map(([place, meters]) => ({ place, meters }));
  return { ...count, worst };
}

export function strayWalks(walks, layAt) {
  const stray = walks.filter(({ from, to }) => {
    const { angle } = layAt([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
    return offSquare(angle, Math.atan2(to[1] - from[1], to[0] - from[0])) > STRAY;
  });
  return { looked: walks.length, stray };
}

export const brokenPer100 = ({ paving, broken }) => (broken / paving) * 100;

export function slabFaults(joints, { looked, stray }) {
  if (joints.paving === 0) return ["no paving was found"];
  const faults = [];
  if (brokenPer100(joints) > MOST_BROKEN_PER_100) faults.push(`${brokenPer100(joints).toFixed(1)} m of slab joints that do not meet per 100 m2 of paving, at most ${MOST_BROKEN_PER_100}`);
  if (stray.length > looked * MOST_STRAY_SHARE) faults.push(`slabs do not run with ${stray.length} of ${looked} stretches of walk, for example at ${stray[0].from.map(Math.round).join()}`);
  return faults;
}
