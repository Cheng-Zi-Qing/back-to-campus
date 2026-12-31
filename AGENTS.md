# Back to Campus: instructions for agents

All rules are in [CLAUDE.md](CLAUDE.md); read it first. People read [README.md](README.md); this file is for you.

## Start here

Run `pnpm harness <school>` at the start of every session and after every finished step. The school is its short id, such as `ui`. It prints what is finished and the one thing to do now:

```
[x] Programs installed          yes
[x] School set up               yes
[x] Campus map ready            yes
[x] Map lined up                yes
[x] Your places listed          45
[>] Buildings made by hand      38 finished, 3 to do, 1 set aside
[ ] Known problems to fix       122
    Waiting for you, or stuck   2
    Loop rounds done            0

Next task:    Van Allen Hall is still a rough shape, make it next: pnpm building ui van-allen
Instructions: .claude/skills/make-building/SKILL.md
```

`[x]` is finished, `[>]` is what to do now, `[ ]` comes later. Do the next task by following the file named in the last line.

## Workflows

What the user asks for decides which file to follow:

- Add a new school: [.claude/skills/new-school/SKILL.md](.claude/skills/new-school/SKILL.md)
- Make or change one building: [.claude/skills/make-building/SKILL.md](.claude/skills/make-building/SKILL.md)
- Work on its own, round after round (loop mode): [.claude/skills/campus-loop/SKILL.md](.claude/skills/campus-loop/SKILL.md)
- Fix or polish one thing: [.claude/skills/polish-campus/SKILL.md](.claude/skills/polish-campus/SKILL.md)

Photos are not in the repository; find them by [docs/PHOTOS.md](docs/PHOTOS.md).

## Where things are

| Part of the harness | What it does | Where |
|---|---|---|
| To-do list | Shows what is finished and the one thing to do now | `pnpm harness <school>` |
| Workflows | Four entry points with an order of work and a definition of done | `.claude/skills/` |
| Rules | What the agent must read first and must never do | `CLAUDE.md`, `AGENTS.md` |
| Generator | Turns map, laser and aerial data into terrain, roads, trees and buildings | `factory/` |
| Parts | Walls, windows, doors, columns, roofs, sky, water, grass, shared by all schools | `src/` |
| Checks | Tests, missing doors and blocked driveways, broken paths, before-and-after pictures | `tools/` |
| Lessons | What worked, what failed and why, updated every round | `docs/` |
| School | Facts, progress, hand-made buildings and photo addresses of one school; stays on this computer, git ignores it | `schools/<id>/` |

## Commands

| Command | Purpose |
|---|---|
| `pnpm harness <school>` | Show what is finished and what to do now |
| `pnpm score <school> [--keep]` | Measure every hand-made place against the laser scan in half a minute: worst faults first, and what became worse |
| `pnpm round <school> "<done>" "<learned>" <file>` | Record a finished round with its score before and after; refuses a round that improved nothing or damaged another place |
| `pnpm join <school> <place>` | Bring the finished desk of a building back into the school: merges its branch and joins the lists, table rows and sections that both sides added, also in the framework's documents when its merge is under way; stops where both changed the same thing |
| `pnpm same <school> [--keep]` | For a change that must not be seen: `--keep` takes pictures and presses every button on the version before, without it the version now is compared pixel by pixel. Time and chance are held still, so the same code gives the same picture |
| `pnpm lanes` | Several lines of work at once: says how far this branch is from main, which files or agreements both sides change, and what belongs to another lane. Rules in `docs/LANES.md`, the lanes themselves in `lanes.json` |
| `pnpm desk <school> <place>` | Set up a separate working folder for one building under `.claude/worktrees/`, with its own branch, map and scan, so that several agents can each make a building at the same time. Commands that open the page wait for each other by themselves |
| `pnpm recover <school> <folder>` | End the graphics process of the test browser once, as a sleeping computer or full graphics memory does, and compare the view before and after: leaves, light and the small map must come back. Run it after changing how textures are drawn or loaded |
| `pnpm trees <school>` | Compare every tree as drawn with the laser scan: height, and how far the crown hangs down; with `golden/leaves.json` it also looks down on up to 400 broadleaf crowns and reports leaves of another season (about 40 seconds) |
| `pnpm shadows <school> [place]` | Check that shadows are there before one arrives: every named place from four sides, by day and at sunset, drawn with the sharp shadows 120 and 190 m behind and again as far ahead; what turns darker comes only when one walks there |
| `pnpm sky <school>` | Check the weather in both looks: shadows come from the sun, clouds never cover it, sunset clouds cool step by step away from the sun, the distance is not gray from the ground or from the air |
| `pnpm daylight <school> [folder]` | Compare sunlit with shaded patches of one material against the photos: how many times brighter, how much warmer |
| `pnpm glass <school> [folder]` | Compare window glass by day with photos from the same cameras: how bright, how different from window to window, upper beside lower ones (about 3 minutes) |
| Compare brick walls with photos: patchiness, a picture that repeats, upright joints, red and joints beside the stone | `pnpm brick <school> [folder]`, see `docs/MATERIALS.md` |
| Whether the campus can be made out from many places, in both looks, by day and at sunset | `[LOOK=real\|drawn] [TIME=day\|sunset] pnpm visibility <school> [folder]`, see `docs/SKY.md` |
| Compare tree crowns with photos: how light, how many greens in one crown, light and dark from leaf to leaf, pale glare | `pnpm crowns <school> [folder] [--trial]`, see `docs/MATERIALS.md` |
| Compare stone and concrete walls with photos: how yellow beside the paving, how stained | `pnpm stone <school> [folder] [--trial]`, see `docs/MATERIALS.md` |
| `pnpm floodlights <school>` | Measure a stadium's field and stands at sunset from the views in `golden/floodlights.json`, and check that no floodlight leaks outside |
| `pnpm facades <school>` | Measure the walls of every building at sunset from a few meters away, on each side, and name those too dark to make out |
| `pnpm names <school>` | Check the names shown while walking: only the building beside you or the ground you stand on, and no name that is on no public map |
| `pnpm signs <school>` | Check building signs: each one needs a photograph or Street View behind it, must agree with the golden cases in `schools/<school>/golden/signs.json`, and may not be cut or hidden by a wall; also reports low walls whose corners stand open |
| `pnpm proportions <school> [place]` | Compare everything made by hand with the scan: size and place of sports fields, gaps and missing parts, sides that were only guessed; around a field also light masts and openings in the stands (about 1 minute) |
| `pnpm sightlines <school> [place]` | Stand where a Street View picture was taken and compare edges: every pier, opening, post and window measured in the picture against ours, in meters. Answers are in `schools/<school>/golden/sightlines.json` |
| `pnpm beside <school> <place> <folder>` | Our model from the camera of every solved Street View picture, next to the photo: same place, direction and angle of view. Cameras are in `golden/sightlines.json`; photos go in `data/raw/photos/<school>/<place>/beside/`, the command prints the names it looks for |
| `pnpm map:pack <school>` | Pack the finished map under its next number into `data/preview/ready-map` and write its name and checksum into `readyMap` of `school.json`; refuses when a private note is inside. It uploads nothing: it prints the command for that, ask the user first |
| `pnpm site <school> [preview\|live]` | Build the website of one school into `dist`, keep only the files it needs, and refuse if a private note, an e-mail address or a folder of this computer is inside. With `preview` or `live` it then uploads to Cloudflare; both are public, so ask the user first. |
| `pnpm online <school> [go <word>\|back\|look]` | Without a last word: list what is merged and not online yet, publish nothing. After the user's yes to that list, `go` with the printed word publishes it; `look` checks the live site afterwards; `back` returns to the version before, also only after a yes. Address and repository are in `schools/<school>/online.json` |
| `pnpm water <school>` | Check open water in the realistic look by day: from straight above it has the color and evenness of the aerial image, and seen flat the far water mirrors the sky (about 40 seconds) |
| `pnpm grass <school>` | Check open lawns in the realistic look by day: from straight above they have the aerial's color and no more mowing stripes than it shows, and the lawn does not change where the grass blades end around the viewer (about 1 minute) |
| `pnpm streets <school>` | Look down on every named street and compare how light the road is with the aerial where the sun shines on it: reports streets drawn as asphalt that are concrete, and the reverse (about half a minute) |
| `pnpm ground <school>` | Look at the ground as a whole: slabs only on walks, plazas and beside streets, no scraps of paving in the grass, road, walk and yard told apart from above |
| `pnpm opening <school> [address]` | Open the built site on a 20 Mbit line: seconds and megabytes until the campus is seen, files that wait in a queue, the longest freeze; build it first with `pnpm site <school>`, or give the address of a live site |
| `pnpm frames <school> [place]` | Time one picture: draw every named place from four sides and from above, then measure the heaviest by day and at sunset; at most 16.7 ms, enough for 60 a second, and what each part of the campus adds; budgets and design in `docs/RUNTIME.md` |
| `pnpm physics <school>` | Send a body through the campus: trees and lamps stop it, steps and slopes are felt, every named place can be reached; rules in `docs/PHYSICS.md` |
| `pnpm interiors <school> ["<building>"]` | Walk through every building one can enter, along the ways in `golden/interiors.json`, there and back: doors stand open, stairs lead up, floors carry, and the walls named there hold. Needs no browser, a few seconds; how to make such a building in `docs/BUILDING.md`; along every way it also looks up and reports a roof that is drawn from above only, so that the sky shows through it |
| `pnpm figure:fit` | Slice the figure through every limb, standing and walking: joints in the middle of the flesh, socks around the calf, no skin through the cloth, arms as far out as a recorded person's; design in `docs/FIGURE.md` |
| `pnpm clothes [--every=8] [--pictures=<folder>]` | Press the keys for walking, skating, turning, jumping, landing and every change between them, and look at the clothes as the game draws them: one table of moves against six faults; design in `docs/FIGURE.md` |
| `pnpm motion <school> [walks]` | Press random keys at real places: a jump never becomes a flight, nobody sinks, is lifted or gets through a wall; how board, jump and hawk feel in numbers; rules in `docs/MOTION.md` |
| `pnpm overgrown <school>` | Find floors, beds and turf of buildings that lie so low over a lawn that its blades come through (about 1.5 minutes) |
| `pnpm footing <school> ["<x>,<z>"]` | Compare the ground that is drawn with the ground the feet stand on, over the whole campus (about 1.5 minutes) |
| `pnpm slabs <school>` | Check the slab joints of all walkable paving: neighboring slabs meet, except at a real turn, and slabs run with their walk. Needs no browser, a few seconds |
| `pnpm lamps <school>` | Compare the street lamps with those seen in photos (`golden/lamps.json`): reports lamps nobody saw, lamps that are missing and lamps standing on a walk. Needs no browser, a few seconds |
| `pnpm wind` | Listen to the wind as it is played: how loud a gust is, how much it swells over the lull, how much it hisses |
| `pnpm photos <school> [count]` | Google Street View links for the sides where a photo from the user helps most |
| `pnpm building <school> <place>` | Measure a building and start its parts list |
| `pnpm photo:measure <json>` | Work out real sizes from one photo |
| `pnpm photo:camera <json>` | Find where a Street View camera really stood from three or more scanned corners, then measure windows and doors on every wall it sees and find where benches or paving lie on the ground; warns when the corners are too close together to fix the scale; the file is described in `docs/BUILDING.md` |
| `pnpm photo:stand <json>` | The same for any photo or drone picture whose camera nobody knows: solves place, direction and lens from four or more scanned points and the edges of round towers, names the mark that is wrong, reads ground, walls and round walls, and lays the picture flat as a plan with a line every 10 m (1 second) |
| `pnpm photo:sheet <folder> <picture>` | All photos of a folder and all pages of its PDFs on one sheet, with name and size |
| `pnpm photo:plane <json>` | Read windows and bands of one flat wall from any photo, without solving the camera: four or more points of the wall known from the laser scan are enough, a fifth tells how far off it can be |
| `pnpm photo:wall "<heading,pitch,fov>" "<x,z>" "<x,z>" …` | Measure windows and doors along one wall in a Street View picture; run it without arguments for the two ways to call it, and add `road=<height>` to have the camera height checked |
| `pnpm scan:slice <school> <west,north,east,south> <low,high> [step] [--wall x1,z1,x2,z2]` | Print the scan between two heights: a grid of heights, and where the roof begins and ends in each strip (1 second). With `--wall` the grid is turned to run along that wall and counts in meters from its first point: use it for every building that does not stand north to south |
| `pnpm scan:map <school> <west,north,east,south> <picture>` | Any box of the campus as one picture: aerial left, laser scan right with a height in meters every few cells and a line every 10 m. Use it to find the steps of a roof, the corners of an outline and what stands beside a building, before reading exact numbers with `scan:slice` (2 seconds) |
| `pnpm heights <school> <west,north,east,south> [step]` | The ground as it is drawn, in numbers, with a `!` where it leaves the heights of the map because it bends only every 2 m. Look here first when ground shows through steps or a walker sinks in |
| `pnpm building:scan <school> <place> <folder>` | Draw the laser scan as shaded relief, heights and aerial at one scale: openings, walkways and parapets are visible at a glance (2 seconds) |
| `pnpm photo:surface <photo> <box> <picture> <box>` | Compare one piece of wall in a photo with the same piece in ours: warmth and how patchy it is. Boxes are `left,top,right,bottom` in pixels, the same real size, with no window, leaf or sky inside |
| `pnpm earth <school> ["<part of a name>"] [--shots <folder>]` | Go along the walls of every building on the map: a wall foot above the ground, earth piled against a wall, earth standing inside |
| `pnpm building:check <school> [place]` | Find doors, driveways and signs that are missing or blocked. For one place it fails while its parts list still has parts to do; without a place it lists every unfinished building |
| `pnpm inspect <school> <place or x,z,meters> <folder>` | Compare what is drawn with the laser scan and with photos: missing or misplaced parts, floating ends, things inside walls. Measures the colors of surfaces against the photo. Gives Google Street View links for sides without a photo |
| `pnpm evidence <school>` | List every Street View position that is only backed by an old picture, with a link; replace it with the newest date, or note that nothing newer exists |
| `pnpm lawns <school> [<folder> [<x,z> ...]]` | List grass that the aerial does not confirm (tree crowns and shadows read as grass); runs by itself after every rebuild and fails on large pieces. With a folder, save pictures: aerial left, ours right, doubtful grass in red |
| `pnpm hollows <school>` | List pits and humps in paved ground: spots that everything around them stands above or below by more than a kerb. A real one (a sunken court, a loading dock) goes into `knownHollows` in `school.json` with the evidence |
| `pnpm closeup <school> [part of a name]` | Stand on each spot listed in `schools/<school>/closeups.json`, look down from standing height and measure the grain between neighbouring pixels; ground that is one stretched picture is a fault. Add a spot for every ground made by hand (a playing field, a plaza) |
| `pnpm walls <school> [<west,north,east,south> <level>]` | List sudden drops in the ground near landmarks that no retaining wall explains; with a box and a height, print the line of the wall there, ready for `retainingWalls` in `school.json` (3 seconds) |
| `pnpm flicker <school> [part of a file name]` | Find places where two materials of a building made by hand lie in one plane and flicker, without a browser (3 seconds for one building, half a minute for all) |
| `pnpm paper <school> [part of a file name]` | Find single sheets in buildings made by hand whose edge ends in the air: floors, ledges and slabs that look like hanging paper, with the length of the open edge, the place, and where to stand to see it. Edges hidden inside a building or closed by the building next door, made by hand or from the template, are left out (15 seconds) |
| `pnpm parked <school>` | List boxes on parking decks that are lower than a door: the laser scan saw parked cars there, not rooms (1 second) |
| `pnpm health <school>` | Run physics, flicker, paper, walkways, earth, decks, bridges, links, signs, names, footing, overgrown beds and sight lines five at a time and print one table, faults first, then what is new since the committed `health.json`; run it after every joined desk and commit the file only when nothing new is left. It also says when a check looked at fewer buildings than the last time. The result is kept and shown by `pnpm harness` (a bit over a minute) |
| `pnpm prove <school> <place id> <folder>` | After making or changing one building: run every check of the campus, the building and the code, and print in full only what is new since the last `pnpm health`; the answer of each check is kept in the folder (15 to 20 minutes, run it in the background and change no file meanwhile) |
| `pnpm levels <school> <part of a file name> <west,north,east,south> [step] [--numbers]` | Compare the roofs of a building made by hand with the laser scan on one grid: where ours is higher or lower, and the patches with both heights (no browser, about ten seconds) |
| `pnpm walkways <school> [--shots <folder>]` | Walk every mapped walk, stair, bridge and service drive from end to end in the real scene: walls across the way, walks under water, sudden drops, and anything that stands through a bridge or a corridor. Then a body walks these ways and the decks of the crafted buildings in both directions, and a way that is free in one direction only is reported with the direction, the place and the height of the step (2 to 3 minutes) |
| `pnpm bridges <school>` | Check that both ends of every bridge meet the ground, across the whole width (1 second) |
| `pnpm decks <school>` | Compare the height of every bridge deck with the laser scan: a footbridge that lies on the street it should cross is a fault (15 seconds) |
| `pnpm outlines <school>`, `pnpm links <school>` | Check outlines, and the paths between buildings |
| `LOOK=both pnpm shots <folder> both` | Same views in both looks, by day and at sunset, on one sheet |
| `pnpm film <school> <name> <file.mp4> [draft\|full]` | Film a flight frame by frame from `schools/<school>/films/<name>.json`, with wind and cheers; needs ffmpeg and the dev server; see `docs/DEV.md` |
| `pnpm sights <school> <folder> "name=x,y,z,compass,pitch,width of view" …` | Photograph from any point in the air (meters; compass 0 is north and 90 east; degrees). Write `"name=x,y,z@x,y,z"` to look at a spot instead of working out the compass, and `+2` in place of y for 2 m above the ground; add `size=1310x772` to get pictures as large as your Street View screenshots, so that the same compass, pitch and view lie on each other; `pnpm paper` prints the whole command for the faults it found. Give the same spots before and after a change, in two folders, and compare. Before it takes the pictures it names every view whose camera stands inside or under a building, and that building (for buildings made by hand it looks straight up at their real parts); from inside, the backs of walls look like floating frames. It takes no picture when one stands under the ground |
| `CLEAN=1 pnpm shots <folder> day "name=x,z,heading,pitch=2500" …` | Photograph the spots you name without the buttons; the last number, if given, is how many milliseconds to fly up first |
| `pnpm patrol <school> <seed> <folder>` | Photograph ten random buildings to look for faults |
| `map.html?school=<school>&opening` | Play the opening again: eyes open from a dream on the start spot. It plays by itself on a visitor's first visit without a spot in the address; a school chooses the spot with `start` in its `landmarks` |
| `pnpm check` | Types, tests, bundle and data tests in one run (tests inside `schools/` run too when a school is on this computer) |
