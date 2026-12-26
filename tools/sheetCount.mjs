import { execFile } from "node:child_process";

const COUNTED = /^(\d+) sheets in \d+ buildings/m;

export function sheetsIn(answer) {
  const found = COUNTED.exec(answer);
  if (found === null) throw new Error(`the paper check gave no count:\n${answer}`);
  return Number(found[1]);
}

export const countSheets = (schoolId) => new Promise((resolve, reject) => {
  execFile("node", ["tools/paper.mjs", schoolId], (_, stdout, stderr) => {
    try {
      resolve(sheetsIn(`${stdout}${stderr}`));
    } catch (error) {
      reject(error);
    }
  });
});
