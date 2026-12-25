const GUESS_WORD = /推测|\bguessed\b/i;
export const SAME_SPOT_METERS = 4;
export const OTHER_SIDE_DEGREES = 60;
const ANSWERS = ["standing", "none", "unclear"];
const MONTH = /^\d{4}-\d{2}$/;

export function unprovenSigns(shown, records) {
  const evidenceOf = new Map(records.map(({ building, evidence }) => [building, evidence]));
  return shown.filter(({ building }) => !evidenceOf.get(building) || GUESS_WORD.test(evidenceOf.get(building)));
}

export function goldenFaults(cases, shown) {
  const signOf = new Map(shown.map((sign) => [sign.building, sign]));
  return cases.flatMap(({ building, name, answer, at }) => {
    const sign = signOf.get(building);
    if (answer !== "standing") return sign === undefined ? [] : [`${name}: a sign is shown, but ${answer === "none" ? "none was seen" : "nobody could tell whether there is one"}`];
    if (sign === undefined) return [`${name}: the sign seen there is missing`];
    const meters = Math.hypot(sign.x - at[0], sign.z - at[1]);
    return meters > SAME_SPOT_METERS ? [`${name}: the sign stands ${Math.round(meters)} m from where it was seen`] : [];
  });
}

function hasSeenTwoSides(seen) {
  return seen.some(({ heading: one }) => seen.some(({ heading: other }) => Math.abs(((one - other + 540) % 360) - 180) >= OTHER_SIDE_DEGREES));
}

export function repeatedCases(cases) {
  const repeated = cases.filter(({ building }, index) => cases.findIndex((other) => other.building === building) < index);
  return repeated.map(({ name }) => `${name}: answered twice, keep one case per building`);
}

export function brokenCases(cases) {
  return cases.flatMap(({ name, answer, at, seen = [], oneLookIsEnough }) => {
    const isDated = seen.length > 0 && seen.every(({ from, month }) => Boolean(from) && MONTH.test(month));
    if (!ANSWERS.includes(answer)) return [`${name}: the answer must be one of ${ANSWERS.join(", ")}`];
    if (!isDated) return [`${name}: write where it was looked at from and the month of the picture`];
    if (answer === "none" && !oneLookIsEnough && !hasSeenTwoSides(seen)) return [`${name}: one side was looked at, that does not prove there is no sign; look at the other entrances or answer unclear`];
    return answer === "standing" && at === undefined ? [`${name}: write where the sign stands`] : [];
  });
}
