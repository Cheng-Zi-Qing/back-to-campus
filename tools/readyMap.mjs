import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function nextStep({ hasMap, hasSources, hasReadyMap, wantsRebuild }) {
  if (wantsRebuild || hasSources || !hasReadyMap) return "build";
  return hasMap ? "already here" : "fetch ready map";
}

const run = (program, args) => {
  const { status, error, stderr } = spawnSync(program, args, { encoding: "utf8" });
  if (status !== 0) throw new Error(`${program} failed: ${error?.message ?? stderr.trim()}`);
};

async function save({ repository, tag, file }, folder) {
  const target = join(folder, file);
  const response = await fetch(`https://github.com/${repository}/releases/download/${tag}/${file}`);
  if (response.ok) await writeFile(target, Buffer.from(await response.arrayBuffer()));
  else run("gh", ["release", "download", tag, "--repo", repository, "--pattern", file, "--dir", folder]);
  return target;
}

export async function fetchReadyMap(readyMap, into) {
  const folder = await mkdtemp(join(tmpdir(), "ready-map-"));
  try {
    const archive = await save(readyMap, folder);
    const found = createHash("sha256").update(await readFile(archive)).digest("hex");
    if (found !== readyMap.sha256) throw new Error(`the downloaded map is damaged: expected ${readyMap.sha256}, got ${found}`);
    await mkdir(into, { recursive: true });
    run("tar", ["-xzf", archive, "-C", into]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
