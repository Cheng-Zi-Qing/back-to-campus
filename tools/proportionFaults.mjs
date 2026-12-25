const FEET = 0.3048;
export const SPORT_SIZES = { football: { wide: 160 * FEET, long: 360 * FEET }, basketball: { wide: 50 * FEET, long: 94 * FEET }, tennis: { wide: 36 * FEET, long: 78 * FEET } };
const SIZE_SLACK = 0.02;
const FARTHEST_CENTER = 1;
const MARGIN_SLACK = 1;

const meters = (value) => `${value.toFixed(1)} m`;

export function fieldFaults(golden, drawn) {
  const { name, sport, center } = golden;
  if (drawn === undefined) return [`${name}: the ${sport} field seen there is not drawn`];
  const standard = SPORT_SIZES[sport];
  const sizes = ["wide", "long"].filter((side) => Math.abs(drawn[side] / standard[side] - 1) > SIZE_SLACK).map((side) => `${name}: the field is ${meters(drawn[side])} ${side}, a ${sport} field is ${meters(standard[side])}`);
  const off = Math.hypot(drawn.center.x - center[0], drawn.center.z - center[1]);
  return off > FARTHEST_CENTER ? [...sizes, `${name}: the field lies ${meters(off)} from where it was seen`] : sizes;
}

export function marginFaults(name, margins) {
  return margins.filter(({ scanned, modelled }) => scanned !== null && modelled !== null && Math.abs(scanned - modelled) > MARGIN_SLACK)
    .map(({ side, scanned, modelled }) => `${name}: ${side} of the field there are ${meters(modelled)} up to the stand, really ${meters(scanned)}`);
}

export function uncheckedPlaces(places, { scored, checklists }) {
  return places.filter(({ detail }) => detail === "crafted").flatMap(({ id, name, madeBeforeChecklists }) => [
    ...(scored.has(id) ? [] : [`${name}: made by hand but never compared with the laser scan`]),
    ...(checklists.has(id) ? [] : [`${name}: made by hand without a checklist${madeBeforeChecklists ? ", before the rule existed" : ""}`]),
  ]);
}

const OPENING = /\b(?:door|window|arch(?:es|ed|way)?\b|entrance|gate|porch|portico)/i;
export const guessedOpenings = (parts) => parts.filter(({ state, part }) => state === "guessed" && OPENING.test(part));
