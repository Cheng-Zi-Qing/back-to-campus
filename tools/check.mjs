import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const CHECKS = [
  { name: "types", command: ["pnpm", "-s", "typecheck"] },
  { name: "tests", command: ["pnpm", "-s", "test"] },
  { name: "bundle", command: ["pnpm", "-s", "exec", "vite", "build"] },
  { name: "factory", command: ["pnpm", "-s", "test:factory"] },
];
const COUNTS = /^\s*(?:Tests\s.*|Errors\s.*|Ran \d+ tests.*)$/gm;
const COLORS = /\u001b\[[0-9;]*m/g;

const run = ({ name, command: [program, ...args] }) =>
  new Promise((resolve) => {
    const chunks = [];
    const child = spawn(program, args, { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) => resolve({ name, code: 1, output: String(error) }));
    child.on("close", (code) => resolve({ name, code: code ?? 1, output: Buffer.concat(chunks).toString().replace(COLORS, "") }));
  });

const SAMPLE_MAP = "public/schools/ui/map.json";
if (!existsSync(SAMPLE_MAP)) {
  process.stderr.write("the sample school has no map yet: run pnpm school ui first\n");
  process.exit(1);
}
const results = await Promise.all(CHECKS.map(run));
for (const { name, code, output } of results) {
  const counts = (output.match(COUNTS) ?? []).map((line) => line.trim()).join("  ");
  process.stdout.write(`${code === 0 ? "ok  " : "FAIL"} ${name}  ${counts}\n`);
  if (code !== 0) process.stdout.write(`${output}\n`);
}
process.exitCode = results.every(({ code }) => code === 0) ? 0 : 1;
