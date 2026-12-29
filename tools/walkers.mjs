import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

const WALKERS = 4;

const send = (file, schoolId, part) => new Promise((resolve, reject) => {
  const walker = fork(fileURLToPath(new URL(file, import.meta.url)), [schoolId, String(part), String(WALKERS)]);
  let report;
  walker.on("message", (message) => { report = message; });
  walker.on("error", reject);
  walker.on("exit", (code) => (code === 0 && report !== undefined ? resolve(report) : reject(new Error(`walkers.failed: part ${part} of ${file} ended with ${code}`))));
});

export const sendWalkers = (file, schoolId) => Promise.all(Array.from({ length: WALKERS }, (_, part) => send(file, schoolId, part)));
