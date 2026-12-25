export const DARKEST_FLOODLIT = 0.07;
export const BRIGHTEST_OUTSIDE = 0.06;

export function floodlitFaults({ field, outside }) {
  return [
    ...field.filter(({ light }) => light < DARKEST_FLOODLIT).map(({ name, light }) => `${name} is too dark under the floodlights: ${light.toFixed(3)}, at least ${DARKEST_FLOODLIT}`),
    ...outside.filter(({ light }) => light > BRIGHTEST_OUTSIDE).map(({ name, light }) => `floodlight leaks onto ${name}: ${light.toFixed(3)}, at most ${BRIGHTEST_OUTSIDE}`),
  ];
}
