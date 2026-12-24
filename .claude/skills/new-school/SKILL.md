---
name: new-school
description: Generate a walkable 3D campus for a new school in the United States from public data. Use when the user wants to add, start or build their own school or campus.
---

# New school

Ask for the full name, the latitude and longitude of the middle of campus, and three to five places the user remembers. Choose a short lower-case id. `pnpm harness <id>` says at any time which step below is next, also after a restart.

1. `pnpm school:new <id> "<name>" <latitude> <longitude>` finds the newest laser survey and aerial photo and writes `schools/<id>/school.json` and `places.json`
2. `pnpm school <id>` chooses the area, downloads the data and builds the map. Run it in the background; when it stops halfway, run it again and it continues
3. `pnpm school:align <id>`, copy the printed offsets into `sourceOffsets`, then `pnpm school <id>` again
4. Add the remembered places to `places.json`, named as Google Maps names them today; put a differing building name in `nameFixes` and a missing named lawn or square in `grounds` of `school.json`, then run `pnpm school <id> --rebuild`. Mark buildings to be made by hand `"detail": "planned"` with their OpenStreetMap id. Public landmarks only; personal memories go in `private/schools/<id>/memories.json`
5. `pnpm dev --port 5199`, then `pnpm trees <id>`, `pnpm sky <id>`, `pnpm names <id>` and `pnpm signs <id>`: tree heights against the laser scan, the sun and sky, the names shown while walking, and signs without evidence. Each must say PASSED. Then `SCHOOL_ID=<id> LOOK=both pnpm shots <folder> both` and look at `sheet.jpg`
6. Show the user `http://localhost:5199/?school=<id>` and ask which building matters most, then use the `make-building` skill

**Done when** `pnpm harness <id>` has moved on to the buildings, the page opens at the first place, `pnpm check` passes (it needs the example: `pnpm school ui`), and the user has seen the campus.

Known breaks and how each was handled: `docs/ROLLOUT.md`, last section. Water and sign colours in `school.json` are placeholders until checked against photos; say so.
