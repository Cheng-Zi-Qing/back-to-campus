import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { faultsOf, filesIn, liveOf, newsOf, short, tagFor, versionBefore, wordFor } from "./onlineRules.mjs";

const USAGE = "usage: pnpm online <school> [go <word> | back [<word>] | look], without a last word it only shows what would go online";
const WORKFLOW = "Put the site online";
const RUNS_READ = 20;
const READY_MS = 180_000;
const [schoolId, wish = "show", word] = process.argv.slice(2);
if (!schoolId || !["show", "go", "back", "look"].includes(wish)) throw new Error(USAGE);
const HOME = `schools/${schoolId}`;
if (!existsSync(`${HOME}/online.json`)) throw new Error(`online.noAddress: ${HOME}/online.json has to say { "repository": "<owner>/<name>", "address": "https://..." }`);
const { repository, address } = JSON.parse(readFileSync(`${HOME}/online.json`, "utf8"));
const say = (text) => process.stdout.write(`${text}\n`);

function ask(program, words, { env = {}, input } = {}) {
  const { status, stdout, stderr } = spawnSync(program, words, { encoding: "utf8", input, env: { ...process.env, ...env } });
  if (status !== 0) throw new Error(`online.${program}Failed: ${words.slice(0, 4).join(" ")}: ${stderr.trim()}`);
  return stdout.trim();
}
const inSchool = (...words) => ask("git", ["-C", HOME, ...words]);
const inHarness = (...words) => ask("git", words);
const linesOf = (text) => text.split("\n").filter(Boolean);
const holds = (folder, older, newer) => spawnSync("git", ["-C", folder, "merge-base", "--is-ancestor", older, newer]).status === 0;
const versionAt = (commit) => ({ school: commit, harness: inSchool("show", `${commit}:framework.txt`), map: JSON.parse(inSchool("show", `${commit}:school.json`)).readyMap.tag });

function readState() {
  inHarness("fetch", "-q", "origin", "main");
  inSchool("fetch", "-q", "--tags", "origin");
  const runs = JSON.parse(ask("gh", ["run", "list", "-R", repository, "-w", WORKFLOW, "-L", String(RUNS_READ), "--json", "databaseId,status,conclusion,headSha,createdAt"]));
  const last = liveOf(runs);
  if (last === undefined) throw new Error("online.neverPublished: no publication that worked was found, start the first one by hand");
  const live = versionAt(last.headSha);
  const next = { ...versionAt(inSchool("rev-parse", "origin/main")), harness: inHarness("rev-parse", "origin/main") };
  return { runs, live, next };
}

const start = (tag) => ask("gh", ["workflow", "run", WORKFLOW, "-R", repository, "--ref", tag]);

function commitOf({ harness, school }) {
  if (inSchool("show", `${school}:framework.txt`) === harness) return school;
  const folder = mkdtempSync(join(tmpdir(), "online-"));
  const env = { GIT_INDEX_FILE: join(folder, "index") };
  try {
    ask("git", ["-C", HOME, "read-tree", school], { env });
    const blob = ask("git", ["-C", HOME, "hash-object", "-w", "--stdin"], { input: `${harness}\n` });
    ask("git", ["-C", HOME, "update-index", "--cacheinfo", `100644,${blob},framework.txt`], { env });
    const tree = ask("git", ["-C", HOME, "write-tree"], { env });
    return ask("git", ["-C", HOME, "commit-tree", tree, "-p", school], { input: `chore(release): build with harness ${short(harness)}\n\nWhy: the site goes online with the newest finished work.\n\nWhat changed: framework.txt.\n\nHow verified: the workflow runs types and tests before it uploads.\n` });
  } finally {
    rmSync(folder, { recursive: true });
  }
}

function show({ runs, live, next }) {
  const faults = faultsOf({
    runs, live, next,
    isHarnessAhead: holds(".", live.harness, next.harness), isSchoolAhead: holds(HOME, live.school, next.school),
    hasMap: spawnSync("gh", ["release", "view", next.map, "-R", repository]).status === 0,
  });
  const newOf = (folder, from, to) => linesOf(ask("git", ["-C", folder, "log", "--no-merges", "--format=%h %s", `${from}..${to}`]));
  say(`online now: school ${short(live.school)}, harness ${short(live.harness)}, ${live.map}`);
  for (const line of newsOf({ live, next, harnessCommits: newOf(".", live.harness, next.harness), schoolCommits: newOf(HOME, live.school, next.school) })) say(line);
  for (const fault of faults) say(`  FAULT ${fault}`);
  return faults;
}

function publish(state) {
  const faults = show(state);
  if (faults.length > 0) return false;
  const wanted = wordFor(state.next);
  if (wish === "show") {
    say(`Nothing was published. Show the user this list; after a yes to it: pnpm online ${schoolId} go ${wanted}`);
    return true;
  }
  if (word !== wanted) {
    say(`  FAULT the word is ${wanted}, not ${word}: something was merged since the user saw the list. Show it again`);
    return false;
  }
  const [commit, tag] = [commitOf(state.next), tagFor(new Date())];
  inSchool("push", "-q", "--atomic", "origin", `${commit}:refs/heads/main`, `${commit}:refs/tags/${tag}`);
  start(tag);
  say(`started ${tag}; when it is done, in about ten minutes: pnpm online ${schoolId} look`);
  return true;
}

function goBack({ runs, live }) {
  const running = runs.find(({ status }) => status !== "completed");
  const tags = linesOf(inSchool("tag", "--list", "online-*"));
  const liveTag = linesOf(inSchool("tag", "--points-at", live.school)).find((tag) => tags.includes(tag));
  const before = versionBefore(tags, liveTag);
  if (running !== undefined || before === undefined) {
    say(`  FAULT ${running === undefined ? "no version before this one is marked" : `a publication is running (${running.databaseId}): wait until it ends`}`);
    return false;
  }
  if (word !== before) {
    say(`online now: ${liveTag}. Nothing was changed. After the user's yes: pnpm online ${schoolId} back ${before}`);
    return word === undefined;
  }
  start(before);
  say(`going back to ${before}; when it is done: pnpm online ${schoolId} look`);
  return true;
}

async function look({ runs: [last] }) {
  if (last.status !== "completed" || last.conclusion !== "success") {
    say(`  FAULT the last publication (${last.databaseId}) is ${last.status} ${last.conclusion}`);
    return false;
  }
  const page = `${address}/map.html?school=${schoolId}`;
  const files = filesIn(await (await fetch(page)).text());
  const answers = await Promise.all(files.map(async (file) => ({ file, status: (await fetch(new URL(file, address), { method: "HEAD" })).status })));
  const faults = answers.filter(({ status }) => status !== 200).map(({ file, status }) => `${file} answers ${status}`);
  const { launch } = await import("./openMap.mjs");
  const browser = await launch();
  try {
    const view = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    view.on("pageerror", ({ message }) => faults.push(`the page reports: ${message}`));
    view.on("response", (response) => { if (response.status() >= 400) faults.push(`${new URL(response.url()).pathname} answers ${response.status()}`); });
    await view.goto(`${page}&eyes#0,0,0,0`);
    await view.waitForFunction(() => document.body.dataset.lighting && document.body.dataset.grown, undefined, { timeout: READY_MS }).catch(() => faults.push("the whole campus never stood"));
  } finally {
    await browser.close();
  }
  say(`${files.length} files named by the page were asked for`);
  for (const fault of faults) say(`  FAULT ${fault}`);
  return faults.length === 0;
}

const state = readState();
const isFine = wish === "look" ? await look(state) : wish === "back" ? goBack(state) : publish(state);
say(isFine ? "PASSED" : "NOT PASSED");
process.exitCode = isFine ? 0 : 1;
