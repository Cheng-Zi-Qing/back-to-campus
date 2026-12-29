const EVENED_TIMES = 5;

function besideOf(faces: readonly number[], count: number): readonly (readonly number[])[] {
  const beside = Array.from({ length: count }, () => new Set<number>());
  faces.forEach((corner, index) => {
    const first = index - (index % 3);
    for (const other of [faces[first] ?? 0, faces[first + 1] ?? 0, faces[first + 2] ?? 0]) beside[corner]?.add(other);
  });
  return beside.map((own) => [...own]);
}

export function evenedNormals(normals: Float32Array, faces: readonly number[]): Float32Array {
  const beside = besideOf(faces, normals.length / 3);
  let from = normals;
  for (let pass = 0; pass < EVENED_TIMES; pass++) {
    const next = new Float32Array(from.length);
    beside.forEach((near, corner) => {
      const sum = [0, 0, 0];
      for (const other of near) for (let axis = 0; axis < 3; axis++) sum[axis] = (sum[axis] ?? 0) + (from[other * 3 + axis] ?? 0);
      const long = Math.hypot(...sum) || 1;
      for (let axis = 0; axis < 3; axis++) next[corner * 3 + axis] = (sum[axis] ?? 0) / long;
    });
    from = next;
  }
  return from;
}
