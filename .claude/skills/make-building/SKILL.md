---
name: make-building
description: Model or correct one campus building against photographs, with measured sizes and an automatic check of doors, driveways and signs. Use when the user names a building to make, fix or refine.
---

# Make one building

Read `docs/BUILDING.md` first and follow its order. Do not start the model before the parts list exists.

1. Ask the user what they remember, then find a photo of every side by `docs/PHOTOS.md`
2. `pnpm building <school> <place id>` writes the measured checklist to `schools/<school>/references/<place id>.md`; list every part of every side in it
3. `pnpm photo:measure <references json>` when a photo shows two walls. Measure, do not estimate
   For an entrance, a porch, piers or signs seen straight on in Street View, write their edges into `golden/sightlines.json` as `docs/BUILDING.md` says and run `pnpm sightlines <school> <place id>` before and after modelling
4. Look for existing parts in `src/architecture/` before writing new ones, then model in `schools/<school>/landmarks/`
5. `pnpm building:check <school> <place id> --shots <folder outside the project>` and compare each picture with its photo
6. `pnpm inspect <school> <place id> <folder outside the project>` with `pnpm dev --port 5199` running. Open `scan.jpg` and `pairs.jpg`, fix every difference, and answer the eight questions for each photo in `references/<place id>_views.json`. For a side without a photo, search first, then give the user the printed Google Street View link and ask for a screenshot
7. For the path to the next building, read `docs/CONNECTIONS.md` and run `pnpm links <school> "<A>" "<B>"`

8. Set its `detail` to `crafted` in `places.json` and run `pnpm harness <school>` for the next task

**Done when** `building:check` lists no missing way in, `pnpm inspect` says PASSED (or only waits for photos the user was asked for), `pnpm check` passes, and every part without a photo is marked 「推测」 and reported to the user.
