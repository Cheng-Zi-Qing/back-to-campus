export const TICK = 1 / 60;
export const LIMITS = { buried: 0.4, wheelBuried: 0.01, feltWithin: 0.36, lifted: 0.4, boardReaches: 10, boardWithin: 3, boardTop: [12, 14], stopsWithin: 20, jump: [0.25, 0.7], hawkReaches: 40 };
const GROUND_WAYS = new Set(["foot", "board"]);
const KEYS = { forward: [1, 1, 1, 0, -1], right: [0, 0, 0, 1, -1], up: [0, 0, 1, -1] };

export function keysFrom(random) {
  const pick = (all) => all[Math.floor(random() * all.length)];
  const isUp = pick(KEYS.up);
  return { forward: pick(KEYS.forward), right: pick(KEYS.right), up: isUp, isJumping: isUp > 0, heading: random() * Math.PI * 2, pitch: (random() - 0.5) * 1.6, isRunning: random() < 0.6, transforms: random() < 0.2, ticks: 5 + Math.floor(random() * 90) };
}

export function strayFaults(before, after, { asked, ground, isInBuilding, wasInBuilding }) {
  return [
    after.way === "hawk" && before.way !== "hawk" && !asked && "became a hawk unasked",
    after.y < ground - LIMITS.buried && after.way !== "water" && "sank into the ground",
    GROUND_WAYS.has(before.way) && GROUND_WAYS.has(after.way) && after.y - before.y > LIMITS.lifted && "was lifted in one tick",
    isInBuilding && !wasInBuilding && "went into a building through its wall",
    !Number.isFinite(after.x + after.y + after.z) && "got lost",
  ].filter(Boolean);
}

export function wheelFaults(wheels, { spot, groundUnder }) {
  const deepest = Math.max(0, ...wheels.map(({ x, y, z }) => ({ y, ground: groundUnder(x, z) })).filter(({ ground }) => Math.abs(ground - spot.y) <= LIMITS.feltWithin).map(({ y, ground }) => ground - y));
  return deepest > LIMITS.wheelBuried ? ["a wheel of the board is in the ground"] : [];
}

const outside = (value, [least, most]) => value < least || value > most;
export const feelFaults = ({ boardAfter, boardTop, stop, jump, hawk }) => [
  boardAfter < LIMITS.boardReaches && `the board does ${boardAfter.toFixed(1)} m/s after ${LIMITS.boardWithin} s, should be ${LIMITS.boardReaches}`,
  outside(boardTop, LIMITS.boardTop) && `the board ends at ${boardTop.toFixed(1)} m/s, should be ${LIMITS.boardTop.join(" to ")}`,
  stop > LIMITS.stopsWithin && `braking from full speed takes ${stop.toFixed(1)} m, at most ${LIMITS.stopsWithin}`,
  outside(jump, LIMITS.jump) && `a jump rises ${jump.toFixed(2)} m, should be ${LIMITS.jump.join(" to ")}`,
  hawk < LIMITS.hawkReaches && `the hawk reaches ${hawk.toFixed(1)} m/s, should be over ${LIMITS.hawkReaches}`,
].filter(Boolean);
