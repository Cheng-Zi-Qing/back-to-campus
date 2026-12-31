const FAULT_LINE = /^\s*((?:FAULT|BROKEN) .+)$/gm;
const SEEN = /\bin (\d+) buildings\b/;
const LINES_EACH = 5;
export const HEALTH_CHECKS = ["walkways", "earth", "flicker", "physics", "interiors", "paper", "decks", "names", "links", "signs", "bridges", "parked", "footing", "overgrown", "sightlines"];

export function readingOf(name, { answer, isPassed }) {
  const faults = [...answer.matchAll(FAULT_LINE)].map(([, line]) => line.trim());
  const seen = SEEN.exec(answer)?.[1];
  return { name, isPassed: isPassed && faults.length === 0, faults, ...(seen === undefined ? {} : { seen: Number(seen) }) };
}

export const seenLess = (before, now) => now.flatMap(({ name, seen }) => {
  const last = before.find((reading) => reading.name === name)?.seen;
  return last !== undefined && seen !== undefined && seen < last ? [{ name, before: last, now: seen }] : [];
});

export function linesOf(readings) {
  const [failed, passed] = [readings.filter(({ isPassed }) => !isPassed), readings.filter(({ isPassed }) => isPassed)];
  return [
    ...failed.flatMap(({ name, faults }) => [
      `NOT PASSED  ${name}`,
      ...faults.slice(0, LINES_EACH).map((fault) => `    ${fault}`),
      ...(faults.length > LINES_EACH ? [`    and ${faults.length - LINES_EACH} more`] : []),
    ]),
    ...passed.map(({ name }) => `passed      ${name}`),
  ];
}

export async function inTurns(jobs, atOnce, run) {
  const answers = [];
  const waiting = [...jobs.entries()];
  const worker = async () => {
    for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) answers[next[0]] = await run(next[1]);
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  return answers;
}
