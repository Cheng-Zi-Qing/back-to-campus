export const GUESS_WORD = "推测";
export const SAME_SPOT_METERS = 4;
const ANSWERS = ["standing", "none", "unclear"];
const MONTH = /^\d{4}-\d{2}$/;

export function unprovenSigns(shown, records) {
  const evidenceOf = new Map(records.map(({ building, evidence }) => [building, evidence]));
  return shown.filter(({ building }) => !evidenceOf.get(building) || evidenceOf.get(building).includes(GUESS_WORD));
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

export function brokenCases(cases) {
  return cases.flatMap(({ name, answer, at, seen = [] }) => {
    const isDated = seen.length > 0 && seen.every(({ from, month }) => Boolean(from) && MONTH.test(month));
    if (!ANSWERS.includes(answer)) return [`${name}: the answer must be one of ${ANSWERS.join(", ")}`];
    if (!isDated) return [`${name}: write where it was looked at from and the month of the picture`];
    return answer === "standing" && at === undefined ? [`${name}: write where the sign stands`] : [];
  });
}
