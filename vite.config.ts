import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import { parseStoneTuning } from "./src/stoneTuning";

const TUNING_ROUTE = "/tuning/stone";
const TUNING_FILE = fileURLToPath(new URL("./data/tuning/stone.json", import.meta.url));
const MAX_BODY_LENGTH = 1000;
const MEMORIES_ROUTE = "/memories";
const PRIVATE_SCHOOLS = fileURLToPath(new URL("./private/schools/", import.meta.url));
const SCHOOL_PATH = /^\/([a-z][a-z-]*)$/;

function saveStoneTuning(): Plugin {
  return {
    name: "save-stone-tuning",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(TUNING_ROUTE, (request, response) => {
        if (request.method === "GET") {
          response.setHeader("content-type", "application/json");
          response.end(readFileSync(TUNING_FILE, "utf8"));
          return;
        }
        let body = "";
        request.on("data", (chunk: Buffer) => { body = (body + chunk.toString()).slice(0, MAX_BODY_LENGTH); });
        request.on("end", () => {
          const tuning = parseStoneTuning(body);
          if (tuning === null) {
            response.statusCode = 400;
            response.end();
            return;
          }
          mkdirSync(dirname(TUNING_FILE), { recursive: true });
          writeFileSync(TUNING_FILE, `${JSON.stringify(tuning, null, 2)}\n`);
          response.statusCode = 204;
          response.end();
        });
      });
    },
  };
}

function serveMemories(): Plugin {
  return {
    name: "serve-memories",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(MEMORIES_ROUTE, (request, response) => {
        const schoolId = SCHOOL_PATH.exec(request.url ?? "")?.[1];
        const file = `${PRIVATE_SCHOOLS}${schoolId}/memories.json`;
        if (schoolId === undefined || !existsSync(file)) {
          response.statusCode = 204;
          response.end();
          return;
        }
        response.setHeader("content-type", "application/json");
        response.end(readFileSync(file, "utf8"));
      });
    },
  };
}

const LONGEST_TEST_MS = 30_000;
const OTHER_DESKS = `${fileURLToPath(new URL("./.claude/worktrees", import.meta.url))}/**`;
const PAGES = ["index.html", "map.html"].map((page) => fileURLToPath(new URL(page, import.meta.url)));

export default defineConfig({
  build: { rolldownOptions: { input: PAGES } },
  test: { testTimeout: LONGEST_TEST_MS },
  assetsInclude: ["**/*.i16"],
  plugins: [saveStoneTuning(), serveMemories()],
  server: { watch: { ignored: ["**/data/tuning/**", OTHER_DESKS] } },
});
