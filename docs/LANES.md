# Two lines of work at once

Buildings and surroundings are often worked on at the same time, in two sessions. `lanes.json` says which files belong to which lane; `pnpm lanes` checks the rules below.

The conflicts git reports are the harmless ones. In December 2026 one side opened ways through buildings while the other gave walls to the body and to flight. Git saw three small conflicts; what it did not see was that the new ways would have been drawn open and stayed solid. The rules are made against that kind.

## Rules

1. **One lane, one session, one worktree.** The lane `buildings` has the buildings, signs and the factory. The lane `surroundings` has sky, ground, water, trees, look, physics and loading. Files in neither lane are shared: change few lines, merge soon
2. **In the other lane only by a small change of its own.** Merge it before the work that needs it
3. **What both sides rely on is written once.** `lanes.json` lists these agreements: walls and ways, roofs, depth, map format, what a school hands over. Take walls from `src/world/campusGround.ts` and never work them out again. When an agreement changes, its test changes with it, and the other side merges main before going on
4. **Merge every finished item.** Run `pnpm lanes` before starting and before opening a pull request; at most eight commits wait. Work kept back for days is what makes conflicts large
5. **`src/mapViewer.ts` only puts parts together.** New behavior goes in a file of its own lane, and one line is added here
6. **One session puts the site online.** Merge main first, run the checks on the merged version, then publish. Say so in the pull request of the school. Publishing needs the user's yes

## What `pnpm lanes` sees

It compares your branch, with uncommitted files, to `origin/main` and to the branches in the other worktrees. It cannot see what another session has not committed yet, nor the repository of a school: there the landmarks, references and golden cases belong to `buildings`, and `PROGRESS.md` is shared, one row per finished item.

A fault is not always a mistake. It says that someone has to look before going on.
