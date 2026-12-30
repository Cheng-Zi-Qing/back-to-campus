const CALMEST_OF_EACH_GROUP = [0, 3, 12, 40] as const;
const LARGEST_LISTED = 255;
export const GROUPS = CALMEST_OF_EACH_GROUP.length;
const LISTED_GROUPS = GROUPS - 1;
const BYTES_PER_SIZE = 4;
export const HEADER_BYTES = LISTED_GROUPS * BYTES_PER_SIZE;

const GROUP_BY_ROUGHNESS = Uint8Array.from({ length: LARGEST_LISTED + 1 }, (_, roughness) => CALMEST_OF_EACH_GROUP.findLastIndex((calmest) => roughness >= calmest));

function groupBeside(left: number, above: number, aboveRight: number): number {
  const roughness = (left + above + aboveRight) >> 1;
  return GROUP_BY_ROUGHNESS[roughness > LARGEST_LISTED ? LARGEST_LISTED : roughness] ?? 0;
}

export function groupOf(folded: Uint16Array, index: number, columns: number): number {
  const isFirstRow = index < columns;
  const left = index % columns === 0 ? 0 : folded[index - 1] ?? 0;
  const above = isFirstRow ? 0 : folded[index - columns] ?? 0;
  const aboveRight = isFirstRow || index % columns === columns - 1 ? 0 : folded[index - columns + 1] ?? 0;
  return groupBeside(left, above, aboveRight);
}

const headerOf = (packed: Uint8Array): DataView => new DataView(packed.buffer, packed.byteOffset, HEADER_BYTES);

export function writeGroupSizes(packed: Uint8Array, sizes: readonly number[]): void {
  sizes.slice(0, LISTED_GROUPS).forEach((size, group) => headerOf(packed).setUint32(group * BYTES_PER_SIZE, size, true));
}

export function groupStarts(packed: Uint8Array): Uint32Array {
  const starts = new Uint32Array(GROUPS);
  for (let group = 0; group < LISTED_GROUPS; group++) starts[group + 1] = (starts[group] ?? 0) + headerOf(packed).getUint32(group * BYTES_PER_SIZE, true);
  return starts;
}

export function unpackHeights(packed: Uint8Array, columns: number): Int16Array {
  const cells = (packed.length - HEADER_BYTES) / 2;
  const next = groupStarts(packed);
  const lows = packed.subarray(HEADER_BYTES, HEADER_BYTES + cells);
  const highs = packed.subarray(HEADER_BYTES + cells);
  const levels = new Int16Array(cells);
  const steps = new Uint16Array(cells);
  for (let rowStart = 0; rowStart < cells; rowStart += columns) {
    let [left, corner, stepLeft] = [0, 0, 0];
    let stepAbove = rowStart === 0 ? 0 : steps[rowStart - columns] ?? 0;
    const rowEnd = Math.min(cells, rowStart + columns);
    for (let index = rowStart; index < rowEnd; index++) {
      const isLast = index === rowStart + columns - 1;
      const stepAboveRight = rowStart === 0 || isLast ? 0 : steps[index - columns + 1] ?? 0;
      const group = groupBeside(stepLeft, stepAbove, stepAboveRight);
      const place = next[group] ?? 0;
      next[group] = place + 1;
      const folded = (lows[place] ?? 0) | ((highs[place] ?? 0) << 8);
      const above = rowStart === 0 ? 0 : levels[index - columns] ?? 0;
      levels[index] = ((folded >> 1) ^ -(folded & 1)) + left + above - corner;
      steps[index] = folded;
      left = levels[index] ?? 0;
      corner = above;
      stepLeft = folded;
      stepAbove = stepAboveRight;
    }
  }
  return levels;
}
