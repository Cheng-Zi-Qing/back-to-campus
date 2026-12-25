const CLEARLY_OTHER = 24;
const MOST_CHANGED = 0.08;

export function resetFaults(before, after) {
  if (before.length !== after.length || before.length === 0) return ["the two pictures cannot be compared"];
  const cells = Array.from({ length: before.length / 3 }, (_, cell) => [0, 1, 2].map((channel) => Math.abs(before[cell * 3 + channel] - after[cell * 3 + channel])));
  const share = cells.filter((cell) => Math.max(...cell) > CLEARLY_OTHER).length / cells.length;
  return share > MOST_CHANGED ? [`${Math.round(share * 100)}% of the picture did not come back: textures or light were lost`] : [];
}

export function gpuProcessOf(processes, home) {
  const own = processes.split("\n").filter((line) => line.includes("--type=gpu-process") && line.includes(home));
  if (own.length !== 1) throw new Error(`expected one graphics process of the test browser, found ${own.length}`);
  return Number(own[0].trim().split(/\s+/)[0]);
}
