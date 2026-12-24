---
name: make-building
description: Model or correct one campus building against photographs, with measured sizes and an automatic check of doors, driveways and signs. Use when the user names a building to make, fix or refine.
---

# Make one building

Read `docs/BUILDING.md` first and follow its order. Do not start the model before the parts list exists.

1. Ask the user what they remember, then find a photo of every side by `docs/PHOTOS.md`
2. `pnpm building <school> <place id>` writes the measured checklist to `schools/<school>/references/<place id>.md`; list every part of every side in it
3. `pnpm photo:measure <references json>` when a photo shows two walls. Measure, do not estimate
4. Look for existing parts in `src/architecture/` before writing new ones, then model in `schools/<school>/landmarks/`
5. `pnpm building:check <school> <place id> --shots <folder outside the project>` and compare each picture with its photo
6. For the path to the next building, read `docs/CONNECTIONS.md` and run `pnpm links <school> "<A>" "<B>"`

7. Set its `detail` to `crafted` in `places.json` and run `pnpm harness <school>` for the next task

**Done when** `building:check` lists no missing way in, `pnpm check` passes, and every part without a photo is marked 「推测」 and reported to the user.
