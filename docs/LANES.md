# Several lines of work at once

Buildings, surroundings and loading are often worked on at the same time, in three sessions. `lanes.json` says which files belong to which lane; `pnpm lanes` checks the rules below.

The conflicts git reports are the harmless ones. In December 2026 one side opened ways through buildings while the other gave walls to the body and to flight. Git saw three small conflicts; what it did not see was that the new ways would have been drawn open and stayed solid. The rules are made against that kind.

## Rules

1. **One lane, one session, one worktree.** The lane `buildings` has the buildings, signs and the factory. The lane `surroundings` has sky, water, ground, trees and leaves, grass, the figure, physics and motion. The lane `loading` has downloads, near and far, materials, looks, and putting the site online. How trees look belongs to `surroundings`; from how far they are drawn is a rule of `docs/RUNTIME.md` and belongs to `loading`. Files in no lane are shared: change few lines, merge soon
2. **In another lane only by a small change of its own.** Merge it before the work that needs it
3. **What all sides rely on is written once.** `lanes.json` lists these agreements: walls and ways, roofs, depth, map format, what a school hands over. Take walls from `src/world/campusGround.ts` and never work them out again. When an agreement changes, its test changes with it, and the others merge main before going on
4. **Merge every finished item.** Run `pnpm lanes` before starting and before opening a pull request; at most eight commits wait. Work kept back for days is what makes conflicts large
5. **`src/mapViewer.ts` and `src/world/campusScene.ts` only put parts together.** They belong to nobody; whoever changes more than the one line for a part tells the others first. New behavior goes in a file of its own lane, and one line is added here. `lanes.json` holds the most lines and functions `mapViewer.ts` may have, and a test counts them. Where things are now:

   | What | File |
   |---|---|
   | Terrain, decks, signs, walls and volumes, before anything is drawn | `src/world/campusPlan.ts` |
   | Everything that stands in the scene, in the order it is made | `src/world/campusScene.ts` |
   | What comes after the first view: far parts, merging, the body, sharp pictures | `src/world/restOfCampus.ts` |
   | Sky, time of day, changing the look, the passes of a picture | `src/look/skies.ts`, `lighting.ts`, `wardrobe.ts`, `picture.ts` |
   | Keys and mouse, eyes, map and names | `src/app/controls.ts`, `src/walk/viewpoint.ts`, `src/app/wayfinding.ts` |
   | What the checks see | `src/inspect/openInspector.ts` |
6. **Merging and publishing are two things.** Every session merges finished work into the main of the harness and of the school at any time. `pnpm online <school>` lists what is new since the last publication; the user says yes to that list, and `go` with the word it printed publishes exactly that. It refuses while another publication runs. Buildings that need a newer map are merged together with that map
7. **Each lane writes its lessons in its own file:** `docs/lessons/<lane>.md`. `docs/DETAIL_PLAYBOOK.md` holds the older ones and is no longer added to: in five days of December 2026, 53 commits of three sessions had changed it

## What `pnpm lanes` sees

It compares your branch, with uncommitted files, to `origin/main` and to the branches in the other worktrees. It cannot see what another session has not committed yet, nor the repository of a school: there the landmarks, references and golden cases belong to `buildings`, and `PROGRESS.md` is shared, one row per finished item.

A fault is not always a mistake. It says that someone has to look before going on.
