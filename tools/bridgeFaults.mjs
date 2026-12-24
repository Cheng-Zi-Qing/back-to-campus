const LARGEST_STEP = 0.25;
const JUST_BEYOND = 0.5;
const SAME_LANDING = 1;
const ACROSS = [-0.35, 0, 0.35];

function endOf(points, isStart) {
  const [end, inner] = isStart ? [points[0], points[1]] : [points.at(-1), points.at(-2)];
  const length = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
  return { end, outX: (end.x - inner.x) / length, outZ: (end.z - inner.z) / length };
}

function isLanding(decks, index, { x, y, z }) {
  return decks.some(({ points }, other) => other !== index && [points[0], points.at(-1)].some((end) => Math.hypot(end.x - x, end.z - z) < SAME_LANDING && Math.abs(end.y - y) < LARGEST_STEP));
}

export function bridgeEndFaults(decks, surfaceBeyond) {
  return decks.flatMap((deck, index) => [true, false].flatMap((isStart) => {
    const { end, outX, outZ } = endOf(deck.points, isStart);
    if (isLanding(decks, index, end)) return [];
    const steps = ACROSS.map((share) => {
      const [x, z] = [end.x + outX * JUST_BEYOND - outZ * deck.width * share, end.z + outZ * JUST_BEYOND + outX * deck.width * share];
      return end.y - surfaceBeyond({ x, z, fromY: end.y, index });
    });
    const worst = steps.reduce((most, step) => (Math.abs(step) > Math.abs(most) ? step : most), 0);
    return Math.abs(worst) > LARGEST_STEP ? [{ kind: deck.kind, name: deck.name, width: deck.width, x: end.x, z: end.z, step: worst }] : [];
  }));
}
