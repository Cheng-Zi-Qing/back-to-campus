# Photos: none in the repository, the agent finds them

Photos are copyrighted by the people who took them. The repository keeps only **web addresses, measured sizes and lists of parts**. After cloning this project, have your Claude or Codex find them as described below and save them in `data/raw/` on your machine (ignored, never committed).

**The newest wins**: build the look from the latest Street View and photos. Street View shows the capture date in the top left; if a newer panorama is nearby, switch to it. When only old pictures exist, you may use them, and write the year and `nothing newer` in the evidence. `pnpm evidence <school>` lists the views that still rest on an old picture.

## Just looking at the map

The University of Iowa is online at <https://ui.back-to-campus.workers.dev>. A school built on this computer opens with `pnpm dev --port 5199` at `http://localhost:5199/?school=<school>`.

## Changing an existing building

1. Open `schools/<school>/references/<place>.md`: it has the photo addresses used for this building and the list of parts for each side
2. Look at the photos again at those addresses; if an address is dead, search by building name on the websites of the architect and the engineers, school design awards, the school's facilities pages, meeting papers of the board that runs the school (they show floor plans and photos of renovations), the campus newspaper and Wikimedia Commons
3. Numbers such as `0203.jpg` in a checklist are local file names of directory photos in `data/raw/facades/<school>/`; the repository does not have them

## Making a new building or a new school

1. First read [BUILDING.md](BUILDING.md): ask what is remembered, find photos of every side, write the checklist, and only then write the model
2. When the school has a building directory, set `buildingDirectory` in `school.json` and run `python factory/facade_photos.py <school> <folder>`: it downloads by building name and assembles a comparison sheet
3. Look at Street View of all four sides yourself first: `pnpm inspect` and `pnpm photos` give Google Street View links aimed at each side; open them one by one with Claude's Chrome extension and note the year and month of capture. Send the links to the user and ask for screenshots only if the extension is not installed or that side has no Street View. Use them only for comparison: no bulk fetching, nothing saved in the repository. A headless browser can open Google Maps but cannot see Street View imagery; do not try to work around this
4. Map, laser scan and aerial source data are downloaded and generated with `pnpm school <school>`; add `--rebuild` to redo it from source data

## When a side has no photo

- **Look at the photos already on this computer before writing "no photo".** `pnpm inspect` names every downloaded photo whose title has the building's name (`LOOK FIRST at …`). The north side of `Schaeffer Hall` was a guess for a hundred rounds while two sharp photos of it lay in `data/raw/`
- **One photo shows what the scan alone does not.** A face that steps out by 0.8 m is a few cells in the scan and nothing in the public map. Slice each long wall every 2 m, once per storey: a step in the numbers is a step in the wall
- A building that won a prize often has a paper by its architects, such as the open proceedings of ACSA. Look for an exploded drawing in it: it shows sides that no photo shows
- For an old building look through the album pages of the state's digital collections. Even a small copy is enough to count windows and shutters, but not to measure them; write the year into the evidence

## Rules

- Check the site's `robots.txt` and license first, and make requests slowly; if a site refuses automated access, use another source
- Do not commit photos, screenshots or textures cut from photos; write only the address, author and license in the checklist or [SOURCES.md](../data/SOURCES.md)
- Do not commit conversation logs either; rewrite what was learned in a conversation as a general method before putting it in a document, without copying the words and without personal stories
- Mark parts for which no photo was found as `guessed`
