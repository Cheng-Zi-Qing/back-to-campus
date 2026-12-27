const NUMBER_AT_END = /(\d+)$/;

export function nextReadyMap(readyMap, { schoolId, sha256 }) {
  if (readyMap.sha256 === sha256) return readyMap;
  const tag = `${schoolId}-map-${Number(NUMBER_AT_END.exec(readyMap.tag)?.[1] ?? 0) + 1}`;
  return { ...readyMap, tag, file: `${tag}.tar.gz`, sha256 };
}

export function withReadyMap(text, was, next) {
  return ["file", "tag", "sha256"].reduce((changed, key) => {
    const [before, after] = [JSON.stringify(was[key]), JSON.stringify(next[key])];
    if (!changed.includes(before)) throw new Error(`school.json does not name ${was[key]}`);
    return changed.replace(before, after);
  }, text);
}
