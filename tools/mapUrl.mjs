const USUAL = "http://localhost:5199/map.html";
const DESKS = "/.claude/worktrees/";

export function mapUrl({ given = process.env.MAP_URL, folder = process.cwd() } = {}) {
  if (given) return given;
  if (folder.includes(DESKS)) throw new Error(`this is a desk, and ${USUAL} shows the main checkout: start the page here with pnpm exec vite --port <a free port> --strictPort and set MAP_URL=http://localhost:<that port>/map.html`);
  return USUAL;
}
