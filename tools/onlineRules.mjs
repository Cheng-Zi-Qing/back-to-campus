const TAG = /^online-\d{8}-\d{4}$/;
const SHORT = 7;
const LONGEST_LIST = 25;

export const short = (commit) => commit.slice(0, SHORT);
export const wordFor = ({ harness, school }) => `${short(school)}-${short(harness)}`;
export const tagFor = (now) => `online-${now.toISOString().slice(0, 16).replaceAll(/[-:]/g, "").replace("T", "-")}`;
export const liveOf = (runs) => runs.find(({ conclusion }) => conclusion === "success");

export function faultsOf({ runs, live, next, isHarnessAhead, isSchoolAhead, hasMap }) {
  const running = runs.find(({ status }) => status !== "completed");
  return [
    ...(running === undefined ? [] : [`a publication is running (${running.databaseId}): wait until it ends`]),
    ...(live.harness === next.harness && live.school === next.school ? ["nothing is new since the last publication"] : []),
    ...(isHarnessAhead ? [] : [`the harness main ${short(next.harness)} does not hold what is online, ${short(live.harness)}`]),
    ...(isSchoolAhead ? [] : [`the school's main ${short(next.school)} does not hold what is online, ${short(live.school)}`]),
    ...(hasMap ? [] : [`the map ${next.map} is not released yet, see "Where the finished maps live" in docs/ROLLOUT.md`]),
  ];
}

const listed = (title, commits) => [`${title}: ${commits.length} new`, ...commits.slice(0, LONGEST_LIST).map((commit) => `    ${commit}`), ...(commits.length > LONGEST_LIST ? [`    and ${commits.length - LONGEST_LIST} more`] : [])];

export const newsOf = ({ live, next, harnessCommits, schoolCommits }) => [
  ...listed("harness", harnessCommits),
  ...listed("school", schoolCommits),
  live.map === next.map ? `map: ${next.map}, the one that is online` : `map: ${live.map} becomes ${next.map}`,
];

export function versionBefore(tags, liveTag) {
  const past = tags.filter((tag) => TAG.test(tag)).toSorted();
  const at = liveTag === undefined ? -1 : past.indexOf(liveTag);
  return at > 0 ? past[at - 1] : undefined;
}

export const filesIn = (html) => [...new Set([...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(([, path]) => path))];
