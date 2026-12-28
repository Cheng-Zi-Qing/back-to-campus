---
name: make-building
description: Model or correct one campus building against photographs, with measured sizes and an automatic check of doors, driveways and signs. Use when the user names a building to make, fix or refine.
---

# Make one building

Read `docs/BUILDING.md` first and follow its order. Do not start the model before the parts list exists. The measured outline and heights are the base that every part is worked out from: "One base before the parts" in `docs/FEATURE.md`; before you report, "Before the user sees it" in the same file.

1. Ask the user what they remember, then find a photo of every side by `docs/PHOTOS.md`
2. Look before modelling. `pnpm building:scan <school> <place id> <folder outside the project>`, open `relief.png`, then `pnpm scan:map` for a wider box with the heights in numbers, read exact edges and heights with `pnpm scan:slice` (with `--wall` when the building stands at an angle), look for its photo in the university's building directory, then the Google satellite picture, then Street View on every side, and inside when there is a court or a field. Count what repeats: ways in, masts, flags, window groups. Note the month of every picture; one taken before a rebuild is no evidence
3. `pnpm building <school> <place id>` writes the measured checklist to `schools/<school>/references/<place id>.md`; list every part of every side in it
4. `pnpm photo:measure <references json>` when a photo shows two walls. Measure, do not estimate. For Street View use `pnpm photo:camera <json>`: give it both ends of a wall, at the top and at the ground, and it reads every wall the picture shows. When it says `SCALE NOT FIXED`, add the missing end before you believe a number. For every other photo, drone pictures too, use `pnpm photo:stand <json>`: it solves the unknown camera and lays the ground flat as a plan. `pnpm photo:wall` is the quick way when both ends of one wall are in the picture
   For an entrance, a porch, piers or signs seen straight on in Street View, write their edges into `golden/sightlines.json` as `docs/BUILDING.md` says and run `pnpm sightlines <school> <place id>` before and after modelling
5. Look for existing parts in `src/architecture/` before writing new ones, then model in `schools/<school>/landmarks/`
6. `pnpm building:check <school> <place id> --shots <folder outside the project>`, then `pnpm beside <school> <place id> <folder outside the project>`: every side next to its photo from the same camera. Compare walls, then ground, then what stands on it
7. `pnpm inspect <school> <place id> <folder outside the project>` with `pnpm dev --port 5199` running. Open `scan.jpg` and `pairs.jpg`, fix every difference, and answer the eight questions for each photo in `references/<place id>_views.json`. For a side without a photo, search first, then give the user the printed Google Street View link and ask for a screenshot
8. For the path to the next building, read `docs/CONNECTIONS.md` and run `pnpm links <school> "<A>" "<B>"`. On a slope, run `pnpm walls <school>`: a sudden drop beside the building is often a retaining wall that the ground grid smeared into grass; confirm it on Street View and register it as `docs/GROUND.md` says

   Then `pnpm flicker <school> <file name>`: two materials in one plane flicker on screen; move the trim 2 cm out or cut the wall behind it
   Then `pnpm paper <school> <file name>`: a floor or ledge whose edge ends in the air looks like hanging paper; close it with the wall, fascia or kerb that is really there, never with another sheet
   Then `pnpm walkways <school>`: nothing it reports may lie beside this building. Go over what is easy to forget: ways into parking under the ground, loading docks, outside stairs, covered corridors, and the walks, lawns and roads that touch the building

9. Set its `detail` to `crafted` in `places.json` and run `pnpm harness <school>` for the next task

**Done when** `pnpm building:check <school> <place id>` and `pnpm proportions <school> <place id>` say PASSED (no part still marked missing, no door, window or way in that is only simplified or guessed), `pnpm inspect` says PASSED (or only waits for photos the user was asked for), `pnpm prove <school> <place id> <folder outside the project>` names nothing new, or only a fault you traced to its cause and wrote into `PROGRESS.md` (it runs every other check, `pnpm check` too), and every part without a photo is marked 「推测」 and reported to the user.
