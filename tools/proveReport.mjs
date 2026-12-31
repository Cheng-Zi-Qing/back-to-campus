export const newsOf = (before, readings) => readings.map(({ name, isPassed, faults }) => {
  const old = new Set(before.find((reading) => reading.name === name)?.faults ?? []);
  const fresh = faults.filter((fault) => !old.has(fault));
  return { name, isPassed: isPassed || (faults.length > 0 && fresh.length === 0), faults: fresh, known: faults.length - fresh.length };
});

export function proofLines(news) {
  const failed = news.filter(({ isPassed }) => !isPassed);
  const passed = news.filter(({ isPassed }) => isPassed);
  return [
    ...failed.flatMap(({ name, faults }) => [`NEW         ${name}`, ...faults.map((fault) => `    ${fault}`)]),
    ...passed.filter(({ known }) => known > 0).map(({ name, known }) => `known       ${name} (${known})`),
    ...passed.filter(({ known }) => known === 0).map(({ name }) => `passed      ${name}`),
    failed.length === 0 ? "PASSED" : `NOT PASSED: ${failed.map(({ name }) => name).join(", ")}`,
  ];
}

export function freshLines(news) {
  const fresh = news.flatMap(({ name, isPassed, faults }) => !isPassed && faults.length === 0
    ? [`DID NOT RUN  ${name}: it failed without naming a fault`]
    : faults.map((fault) => `NEW since the last time  ${name}: ${fault}`));
  return fresh.length === 0 ? ["nothing new since the last time"] : fresh;
}
