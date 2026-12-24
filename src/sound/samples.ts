export function loopOf(recording: Float32Array, seam: number): Float32Array<ArrayBuffer> {
  const length = recording.length - seam;
  return Float32Array.from({ length }, (_, index) => {
    const sample = recording[index] ?? 0;
    if (index >= seam) return sample;
    const share = index / seam;
    return sample * Math.sqrt(share) + (recording[length + index] ?? 0) * Math.sqrt(1 - share);
  });
}
