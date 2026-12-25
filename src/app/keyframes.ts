export type Key = readonly [second: number, value: number];

export function valueAt(keys: readonly Key[], seconds: number): number {
  const later = keys.findIndex(([at]) => at > seconds);
  const [from, to] = [keys[later === -1 ? keys.length - 1 : Math.max(0, later - 1)], keys[later]];
  if (from === undefined) return 0;
  if (to === undefined) return from[1];
  const share = Math.min(1, Math.max(0, (seconds - from[0]) / (to[0] - from[0])));
  return from[1] + (to[1] - from[1]) * share * share * (3 - 2 * share);
}
