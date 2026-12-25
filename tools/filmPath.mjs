const PARTS = ["x", "z", "up", "heading", "pitch"];

export function poseAt(keys, seconds) {
  const at = Math.min(keys.at(-1).at, Math.max(keys[0].at, seconds));
  const next = Math.max(1, keys.findIndex((key) => key.at >= at));
  const [from, to] = [keys[next - 1], keys[next]];
  const span = to.at - from.at;
  const share = (at - from.at) / span;
  const slope = (index, part) => slopeAt(keys, index, part);
  const [square, cube] = [share ** 2, share ** 3];
  return Object.fromEntries(PARTS.map((part) => [part,
    from[part] * (2 * cube - 3 * square + 1) + slope(next - 1, part) * span * (cube - 2 * square + share)
    + to[part] * (3 * square - 2 * cube) + slope(next, part) * span * (cube - square)]));
}

function slopeAt(keys, index, part) {
  if (index === 0 || index === keys.length - 1) return 0;
  const [before, here, after] = [keys[index - 1], keys[index], keys[index + 1]];
  const isTurning = (here[part] - before[part]) * (after[part] - here[part]) <= 0;
  return isTurning ? 0 : (after[part] - before[part]) / (after.at - before.at);
}

export function evened(heights, reach) {
  const once = (levels) => levels.map((_, index) => {
    const near = Math.min(reach, index, levels.length - 1 - index);
    const around = levels.slice(index - near, index + near + 1);
    return around.reduce((sum, level) => sum + level, 0) / around.length;
  });
  return once(once(heights));
}

export function duskAt([from, to], seconds) {
  const share = Math.min(1, Math.max(0, (seconds - from) / (to - from)));
  return share * share * (3 - 2 * share);
}

const LEASH_METERS = 50;
export function shadedFor(home, camera) {
  const away = Math.hypot(camera.x - home.x, camera.z - home.z);
  if (away <= LEASH_METERS) return home;
  const share = 1 - LEASH_METERS / away;
  return { x: home.x + (camera.x - home.x) * share, z: home.z + (camera.z - home.z) * share };
}

export function openAt(blink, seconds) {
  if (blink === undefined) return 1;
  const [from, shut] = blink;
  return 1 - Math.min(1, Math.max(0, (seconds - from) / (shut - from))) ** 2;
}
