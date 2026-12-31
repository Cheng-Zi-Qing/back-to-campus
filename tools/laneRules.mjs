export const MOST_COMMITS = 8;
const SHARED = "shared";

export function laneOf(file, { lanes, shared = [] }) {
  const claims = Object.entries({ ...lanes, [SHARED]: shared }).flatMap(([lane, paths]) => paths.filter((path) => file.startsWith(path)).map((path) => ({ lane, length: path.length })));
  return claims.toSorted((one, other) => other.length - one.length)[0]?.lane ?? SHARED;
}

export const addedLines = (patch) => patch.split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++")).map((line) => line.slice(1).trim()).filter(Boolean);
export const hasLanded = (onBranch, onMain) => onBranch.length > 0 && onBranch.every((line) => onMain.includes(line));

const inBoth = (some, others) => some.filter((file) => others.includes(file));
const few = (files) => files.join(", ");

function ownLane(files, rules) {
  const counted = Object.keys(rules.lanes).map((lane) => ({ lane, count: files.filter((file) => laneOf(file, rules) === lane).length }));
  const [most] = counted.toSorted((one, other) => other.count - one.count);
  return most.count > 0 ? most.lane : SHARED;
}

export function judgeLanes({ rules, mine, onMain, elsewhere, commits, behind }) {
  const lane = ownLane(mine, rules);
  const strayed = mine.filter((file) => ![lane, SHARED].includes(laneOf(file, rules)));
  const both = inBoth(mine, onMain);
  const changed = Object.entries(rules.agreements).filter(([, { files }]) => inBoth(files, onMain).length > 0);
  const faults = [
    ...(both.length > 0 ? [`main changed the same files since you began: ${few(both)}. Merge origin/main now`] : []),
    ...changed.map(([name, { check }]) => `main changed the agreement "${name}" since you began. Merge origin/main, read what changed, then run ${check}`),
    ...elsewhere.flatMap(({ branch, files }) => (inBoth(mine, files).length > 0 ? [`${branch} is changing the same files: ${few(inBoth(mine, files))}. Settle who goes first`] : [])),
    ...(strayed.length > 0 ? [`not in the lane "${lane}": ${few(strayed)}. Put them in a small change of their own and merge that first`] : []),
    ...(commits > MOST_COMMITS ? [`${commits} commits are not merged, ${MOST_COMMITS} at most: merge what is finished`] : []),
  ];
  return { lane, behind, commits, faults };
}
