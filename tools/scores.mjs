const PLACEMENT_POINTS = 60;
const WAY_POINTS = 150;
const WAY_KINDS = new Set(["a walk under water", "a tree grows through a bridge", "a wall across the walk", "a sudden drop", "something stands through the bridge"]);
const placementPoints = ({ kind }) => (WAY_KINDS.has(kind) ? WAY_POINTS : PLACEMENT_POINTS);
const NOISE = 15;
export const WORTH_FIXING = 150;
export const STALLED_AFTER = 2;

export function scoreOf({ faults, placement }) {
  return faults.reduce((sum, { points }) => sum + points, 0) + placement.reduce((sum, fault) => sum + placementPoints(fault), 0);
}

export const totalOf = ({ places }) => Object.values(places).reduce((sum, place) => sum + scoreOf(place), 0);

export const plainBuildings = (buildings) => buildings.filter(({ isUniversity, isLandmark }) => isUniversity && !isLandmark).map(({ name }) => name);

export function worseThan(before, now) {
  return Object.entries(now.places).flatMap(([id, place]) => {
    const earlier = before.places[id];
    if (earlier === undefined) return [];
    const [was, is] = [scoreOf(earlier), scoreOf(place)];
    return is > was + NOISE ? [{ id, was, is }] : [];
  });
}

export function worstFaults({ places }) {
  return Object.entries(places).flatMap(([id, { faults, placement }]) => [
    ...faults.map((fault) => ({ id, points: fault.points, text: faultText(fault) })),
    ...placement.map(({ kind, x, z, detail }) => ({ id, points: placementPoints({ kind }), text: `${kind} at ${x.toFixed(1)},${z.toFixed(1)}: ${detail}` })),
  ]).toSorted((a, b) => b.points - a.points);
}

function faultText({ kind, x, z, area, scanned, modelled, is_thin: isThin }) {
  const what = isThin ? "outline off" : kind === "missing" ? "missing or too low" : "too much or too high";
  return `${what} at ${x},${z}: ${area} m2, scan ${scanned} m, ours ${modelled} m`;
}

export function verdict(before, now, { unmeasured }) {
  if (before === undefined) return { refusal: "no kept score to compare with: run pnpm score <school> --keep before the first round" };
  if (before.rules !== now.rules) return { refusal: "the checks changed since the score was kept: run pnpm score <school> --keep on the version before the fix, then finish the round" };
  const worse = worseThan(before, now);
  if (worse.length > 0) return { refusal: `made worse: ${worse.map(({ id, was, is }) => `${id} ${was} -> ${is}`).join(", ")}` };
  const [was, is] = [totalOf(before), totalOf(now)];
  const plain = before.plain && now.plain ? { was: before.plain.length, is: now.plain.length } : undefined;
  const sheets = before.sheets === undefined || now.sheets === undefined ? undefined : { was: before.sheets, is: now.sheets };
  if (sheets !== undefined && sheets.is > sheets.was) return { refusal: `more paper-thin sheets: ${sheets.was} -> ${sheets.is}, see pnpm paper` };
  if (is >= was && !hasFewer(plain) && !hasFewer(sheets) && !unmeasured) return { refusal: `the score did not improve (${was} -> ${is}): keep working, or add --unmeasured "<why the score cannot show it>"` };
  return { was, is, plain, ...(sheets === undefined ? {} : { sheets }) };
}

const hasFewer = (counted) => counted !== undefined && counted.is < counted.was;

export const isStalled = (rounds) => rounds.length >= STALLED_AFTER && rounds.slice(-STALLED_AFTER).every(({ score, plain, sheets }) => score !== undefined && score.is >= score.was && !hasFewer(plain) && !hasFewer(sheets));
