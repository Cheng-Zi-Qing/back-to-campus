import { withoutLoadingDocks } from "./loadingDocks.mjs";

export function inspectVerdict({ isScanned, hasComparison, differences, faults, docks, open, unseen, offColor }) {
  const placed = withoutLoadingDocks(faults, docks);
  const unexplained = differences.filter(({ reason }) => reason === null).length;
  const isPassed = isScanned && hasComparison && unexplained + placed.length + open.length + unseen.length + offColor.length === 0;
  const text = isPassed ? "PASSED" : `NOT PASSED: ${unexplained} differences without a reason, ${placed.length} placement faults, ${open.length} photo questions open, ${unseen.length} sides without a photo, ${offColor.length} surfaces off color or not measured`;
  return { isPassed, placed, text };
}
