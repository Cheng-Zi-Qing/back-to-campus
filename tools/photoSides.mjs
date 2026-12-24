const SIDES = { 东: "east", 南: "south", 西: "west", 北: "north" };
const GUESSED = /推测|没做|简化/;

export function guessedSides(checklist) {
  const rows = checklist.split("\n").reduce(({ side, found }, line) => {
    if (line.startsWith("## ")) return { side: /面/.test(line) ? SIDES[line.slice(3).trim()[0]] : undefined, found };
    return { side, found: side !== undefined && line.startsWith("|") && GUESSED.test(line) ? [...found, side] : found };
  }, { side: undefined, found: [] }).found;
  return Object.entries(Object.groupBy(rows, (side) => side)).map(([side, { length }]) => ({ side, parts: length }));
}
