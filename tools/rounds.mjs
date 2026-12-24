export const NOTHING_NEW = "nothing new";
const DUTIES = [
  { every: 3, name: "patrol", todo: "photograph ten random buildings with pnpm patrol and a new seed, add every fault to PROGRESS.md" },
  { every: 5, name: "review", todo: "read the last five rounds in rounds.json; turn a mistake made twice into a test, a script used twice into a pnpm command, a step that did not help into a corrected skill" },
  { every: 5, name: "report", todo: "tell the user in a few lines what changed, what is still a guess and what waits for them; then go on" },
  { every: 10, name: "fresh session", todo: "finish here and ask the user to start a new session with the same sentence" },
];

export const dueAfter = (count) => (count === 0 ? [] : DUTIES.filter(({ every }) => count % every === 0));

export function withRound(rounds, { date, did, learned, filedIn, ...measured }, exists) {
  if (learned !== NOTHING_NEW && !filedIn) throw new Error(`say where the lesson was written down, or pass "${NOTHING_NEW}"`);
  if (filedIn && !exists(filedIn)) throw new Error(`${filedIn} does not exist: write the lesson down first`);
  return [...rounds, { round: rounds.length + 1, date, did, learned, filedIn, ...measured }];
}
