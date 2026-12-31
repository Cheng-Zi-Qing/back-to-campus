import { spawnSync } from "node:child_process";
import { HEAVY_WORK, takeTurn, underTurn } from "./browserTurn.mjs";

const wanted = process.argv.slice(2);
if (wanted.length === 0) await takeTurn(HEAVY_WORK.check);
const { status } = spawnSync("pnpm", ["-s", "exec", "vitest", "run", "--exclude", ".claude/worktrees/**", ...wanted], { stdio: "inherit", env: underTurn(HEAVY_WORK.check) });
process.exitCode = status ?? 1;
