# Materials, color and light: the plan

Status on 2026-12-27: a plan, nothing of it is built. The user asked for materials, color and light that look real; shapes, windows and doors only have to be about right.

## What is wrong today

Compared with `pnpm beside`: 25 views of three buildings (`Chemistry Building`, `Lindquist Center`, `Art Building West`), each from the camera of its Street View picture. Four faults come back on all or most of them, so they are put right once for the campus, not building by building.

| Fault | In the photos | Ours |
|---|---|---|
| Light too cold, shade too dark | Concrete is warm; under a tree one still sees leaves, bark and ground | Concrete is a neutral gray; trees and shade turn blackish and bluish |
| Glass is one flat dark blue | Every pane differs: trees, sky and the house opposite, a blind, a room | Nearly every pane is the same, and nothing nearby is mirrored |
| Brick is too busy | An even wall from afar, small differences and traces of water up close | Broad blotches on `Lindquist Center`, a grid that repeats on `Chemistry Building` |
| Leaves look like plastic | Light comes through them, yellow and green side by side | One dark green mass |

Measured on one stretch of concrete, South Madison Street, in three pairs of pictures (2024-06), in CIELAB:

| | Lightness | Yellow (b) |
|---|---|---|
| Photos | 79 to 81 | +7 to +10 |
| Ours | 71 | +1 to +2 |

**These numbers give a direction, not a target.** Street View sets its own exposure and color balance, and the hour and weather differ from ours. Do not tune one material until it matches one photo.

## Rules

1. **Light first.** It changes the look of every material; a brick tuned under the old light has to be tuned again
2. **Compare shares, not single values**: shade against sun on one wall, brick against concrete in one picture, over several photos. Only faces lit the same way are compared (`pnpm photo:surface`, and "Brick walls too dark overall" in [DETAIL_PLAYBOOK.md](DETAIL_PLAYBOOK.md))
3. **The check before the change** ([FEATURE.md](FEATURE.md)): it has to fail on the unchanged version, and is committed by itself
4. **Judge on real buildings.** Old and new are switched from one camera with `trial=materials` in the address and the key M. This switch belongs to the school and changes materials of walls only; light needs one of its own, made in step 1. The user looks at it on this computer before anything is merged
5. **Invent nothing.** Blinds, curtains and rooms behind glass follow Street View; without a photo they are `guessed`
6. **Everything starts from the sun** ([SKY.md](SKY.md)): no light without a source, in the mirror of the river either
7. **Time and memory stay in the account** ([RUNTIME.md](RUNTIME.md)): `pnpm frames` before and after, by turns; at most 16.7 ms. The ground already reads 15 of 16 pictures and gets no new one

## Steps

Each step is one branch and one pull request, and can be taken back alone.

| | Step | What to try | Done when |
|---|---|---|---|
| 1 | Light and color | Balance of sun, sky and light from the ground; the curve that turns light into screen color (now ACES). First by day, then at sunset | The share of shade to sun on brick, concrete and trees lies within the spread of the photos; `pnpm sky`, `pnpm shadows`, `pnpm facades`, `pnpm floodlights` and `pnpm water` pass |
| 2 | Glass | Mirror what stands around the building, not only the sky; small differences from pane to pane | Panes of one front are no longer alike, and trees and houses opposite can be told in them; the glow at night is unchanged |
| 3 | Brick, stone and concrete | Take out the repeating grid and the blotches; fine differences and traces of water as the photos show them | No repeat can be measured from 50 m; the patchiness of `pnpm photo:surface` is near the photo |
| 4 | Leaves | Light through the leaf, spread of greens within one crown | Lightness and spread of color lie within the photos, in sun and in shade |

## Not getting in the way of the other work

Two other sessions are at work: one on buildings, one on the figure, flight and physics. [LANES.md](LANES.md) holds; in addition:

| Files | Who | Rule for this work |
|---|---|---|
| `schools/`, building parts in `src/architecture/`, `factory/` | Buildings | Not touched. A color that is wrong on one building is noted for that session, not changed here |
| `src/figure/`, `src/walk/`, `src/physics/` | Figure | Not touched |
| `src/atmosphere/sunShadows.ts`, `src/assets/grass/grassBlades.ts`, `src/app/controls.ts`, `src/app/keys.ts`, `src/world/water.ts`, `src/world/waterShading.ts`, `src/world/restOfCampus.ts`, `src/mapViewer.ts` | Changed on the figure branch | Not touched until that branch is merged |
| The rest of `src/atmosphere/`, `src/look/`, `src/renderer.ts` | This work, step 1 | Say so before starting; the figure is lit by the same light and has to be looked at again afterwards |
| `src/architecture/windowGlass.ts`, `windowRooms.ts`, `windowLights.ts` | This work, step 2 | Buildings lane: a small change of its own, merged soon |
| `src/architecture/facadeMaterials.ts`, `paintStone.ts`, `weathering.ts`, `wornSurface.ts` | This work, step 3 | The buildings session adds materials here all the time. New looks go in new files and replace the old ones in one short commit; names of materials stay as they are |
| `src/world/trees.ts`, `src/assets/trees/` | This work, step 4 | Not at the same time as work on trees or grass |

- One worktree of its own, `.claude/worktrees/materials`; the main checkout belongs to the buildings session
- `pnpm lanes` before starting and before every pull request, and `git fetch` with it: the other branches move every hour
- One step at a time. The next one starts from `main` after the last one is merged
- Commands that open the page wait for each other by themselves. Milliseconds are only believed when no other session uses the graphics card
- Putting the site online is done by one session and needs the user's yes

## Left open

- Step 1 has not been measured against enough photos: `Lindquist Center` and `Chemistry Building` give a few usable patches only. Collect at least ten pairs of sunlit and shaded patches first, from different buildings and months
- Which way of mirroring the surroundings is cheap enough for the glass is not known; it has to be measured
- The drawn look keeps its own light (`drawn.ownLight` in `src/atmosphere/weather.ts`) and is not part of this plan
