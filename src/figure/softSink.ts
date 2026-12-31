export function softSinks(over: readonly number[], reaches: number): readonly number[] {
  const near = Array.from({ length: reaches * 2 + 1 }, (_, index) => index - reaches);
  const around = (values: readonly number[], index: number): readonly number[] => near.map((off) => values[(index + off + values.length) % values.length] ?? 0);
  const bells = near.map((off) => 1 + Math.cos((off / (reaches + 1)) * Math.PI));
  const whole = bells.reduce((sum, value) => sum + value, 0);
  const widest = over.map((_, index) => Math.max(...around(over, index)));
  return widest.map((_, index) => around(widest, index).reduce((sum, value, slot) => sum + (value * (bells[slot] ?? 0)) / whole, 0));
}
