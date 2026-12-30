const CONFLICT = /^<<<<<<< .*\n([\s\S]*?)^\|\|\|\|\|\|\| .*\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> .*$/gm;
const ONE_LINE_LIST = /^(.*\[)([^[\]]*)(\].*)$/;
const ONE_LINE_IMPORT = /^(import (?:type )?\{ )([^{}]*)( \} from .*)$/;

const CALL = /^\s*\.\.\..*\),?\s*$/;
const NAMED_TEXT = /^\s*("[^"]+"): "[^"]*"$/;
const PROSE = /^(#+ |- |\| |\s*$)/;
const HEADING = /^#+ /;

const linesOf = (part) => (part === "" ? [] : part.replace(/\n$/, "").split("\n"));
const bare = (line) => line.replace(/,\s*$/, "");
const without = (items, others) => items.filter((item) => !others.includes(item));

export function joinText(text) {
  let open = 0;
  const joined = text.replace(CONFLICT, (whole, ours, base, theirs) => {
    const sides = { ours: linesOf(ours), base: linesOf(base), theirs: linesOf(theirs) };
    const lines = joinEntries(sides) ?? joinProse(sides) ?? joinOneLineLists(sides);
    if (lines === null) open += 1;
    return lines === null ? whole : lines.join("\n");
  });
  return { text: joined, open };
}

const isWholeCall = (line) => CALL.test(line) && line.split("(").length === line.split(")").length;

function areNamedOnce(entries) {
  const names = entries.map((entry) => NAMED_TEXT.exec(entry)?.[1]);
  return !names.includes(undefined) && new Set(names).size === names.length;
}

function joinEntries({ ours, base, theirs }) {
  const [mine, before, other] = [ours, base, theirs].map((lines) => lines.map(bare));
  if (without(before, mine).length > 0 || without(before, other).length > 0) return null;
  const endsWithComma = [ours, theirs].map((lines) => /,\s*$/.test(lines.at(-1) ?? ""));
  if (endsWithComma[0] !== endsWithComma[1]) return null;
  const entries = [...mine, ...without(other, mine)];
  const isList = [...ours, ...theirs].every((line) => /[}\]],?\s*$/.test(line) || isWholeCall(line)) || areNamedOnce(entries);
  const isStatements = [...ours, ...theirs].every((line) => line.endsWith(";"));
  if (!isList) return isStatements && before.length === 0 ? [...ours, ...without(theirs, ours)] : null;
  return entries.map((entry, index) => (index < entries.length - 1 || endsWithComma[0] ? `${entry},` : entry));
}

function joinProse({ ours, base, theirs }) {
  if (base.length > 0 || ![...ours, ...theirs].every((line) => PROSE.test(line))) return null;
  if (!HEADING.test(theirs[0] ?? "")) return [...ours, ...without(theirs, ours)];
  return ours.at(-1) === "" ? [...ours, ...theirs] : [...ours, "", ...theirs];
}

function joinOneLineLists({ ours, base, theirs }) {
  if (ours.length !== base.length || theirs.length !== base.length) return null;
  const lines = ours.map((line, index) => joinList(ONE_LINE_LIST, line, base[index], theirs[index]) ?? inAlphabet(joinList(ONE_LINE_IMPORT, line, base[index], theirs[index])));
  return lines.includes(null) ? null : lines;
}

function inAlphabet(line) {
  return line && line.replace(ONE_LINE_IMPORT, (_, start, names, end) => `${start}${names.split(", ").sort((a, b) => a.localeCompare(b)).join(", ")}${end}`);
}

function joinList(shape, ...sides) {
  const [ours, base, theirs] = sides.map((line) => shape.exec(line));
  if (!ours || !base || !theirs || ours[1] !== theirs[1] || ours[3] !== theirs[3]) return null;
  const [mine, before, other] = [ours, base, theirs].map(([, , items]) => items.split(",").map((item) => item.trim()));
  const gone = without(before, other);
  return `${ours[1]}${[...without(mine, gone), ...without(without(other, before), mine)].join(", ")}${ours[3]}`;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

export function joinJson(base, ours, theirs, path = "") {
  if (same(ours, theirs) || same(base, theirs)) return ours;
  if (same(base, ours)) return theirs;
  if ([base, ours, theirs].every(Array.isArray)) {
    const has = (list, item) => list.some((other) => same(other, item));
    const kept = ours.filter((item) => !has(base, item) || has(theirs, item));
    return [...kept, ...theirs.filter((item) => !has(base, item) && !has(ours, item))];
  }
  if (![ours, theirs].every(isRecord)) throw new Error(`both sides changed ${path || "the whole file"}`);
  const before = isRecord(base) ? base : {};
  const keys = [...new Set([...Object.keys(ours), ...Object.keys(theirs)])].filter((key) => !(key in before) || (key in ours && key in theirs));
  return Object.fromEntries(keys.map((key) => [key, joinJson(before[key], ours[key] ?? before[key], theirs[key] ?? before[key], `${path}/${key}`)]));
}
