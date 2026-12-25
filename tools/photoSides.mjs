const SIDE_HEADING = /^## (East|South|West|North) side/;
const STATE_CELL = 3;
const UNSURE_STATES = ["guessed", "missing", "simplified"];

const needsLook = (line) => UNSURE_STATES.includes(line.split("|")[STATE_CELL]?.trim()) || (line.startsWith("|") && /\bguessed\b/i.test(line));

export function guessedSides(checklist) {
  const rows = checklist.split("\n").reduce(({ side, found }, line) => {
    if (line.startsWith("## ")) return { side: SIDE_HEADING.exec(line)?.[1].toLowerCase(), found };
    return { side, found: side !== undefined && needsLook(line) ? [...found, side] : found };
  }, { side: undefined, found: [] }).found;
  return Object.entries(Object.groupBy(rows, (side) => side)).map(([side, { length }]) => ({ side, parts: length }));
}
