# The figure: person, skateboard, hawk

Agreed with the user on 2026-12-26 and 27: a figure made in code, seen from behind (B goes back to the eyes), in a loose fan tee, shorts and cap in black and gold. Going fast is done on a skateboard, flying as a red-tailed hawk. How one moves and changes between them is in [MOTION.md](MOTION.md); this page is about what one sees.

## Rules

| Part | Real | In the campus |
|---|---|---|
| Body | 1.75 m tall | The same height as the body in the physics; joints bend only as far as a person's |
| Feet | The foot on the ground does not slide | The step follows the distance covered, not the clock |
| Lean | Into the turn, by the sideways push against gravity | Computed from the movement, never animated by itself |
| Board | Both soles flat on the deck, one foot down to kick; the wheels stay on the ground when the deck tilts | Seated on the ground under its four wheels (`src/figure/boardSeat.ts`), never on the one point under the body; it comes along in a jump |
| Hawk | Beats hard when climbing or slow, glides when fast, folds its wings where there is no room | From thrust and speed; feathers one by one after flight photographs, larger than life at 2.6 m |
| Wind of the wings | Felt only close to the ground | Grass bends, water ripples, a few drops; no clouds of mist |
| Shadow and mirror | The figure has both, in every picture | An analytic shadow of capsules, drawn anew in every picture |

The person's clothes carry no mark of a maker. The school's mascot is a trademark and is not drawn.

## Arriving

Body and figure load right after the first view, before the rest of the campus grows. Until then the view button and the hint for jump, hawk and board are dim; an E pressed early is remembered.

## Trying it

`figure.html` on the local server shows the figure alone, with every way of moving, slowly if wanted. The figure only reads `src/walk/travel.ts` and never changes the movement.

## Sizes of the body

The mean of 4,082 men in the [ANSUR II report](https://tools.openlab.psu.edu/publicData/ANSURII-TR15-007.pdf), scaled to 1.78 m, not an eye measure. `src/figure/proportions.test.ts` holds the numbers and measures the posed mesh: lengths of limbs, girth of neck, forearm, calf and ankle, room in the shirt, slope of the shoulders, height of the collar at the nape and at the breastbone.

- The head is measured too: 15.6 cm wide, 20.2 cm long (`src/figure/head.ts`). The first figure wore a full helmet, 25 by 30 cm; the body below was right and the person still looked like a toy. Cap and sunglasses stay, a face need not be perfect behind them
- The camera stands 4.4 m behind. Nearer, a wide lens looking down makes the head large and the legs short
- Measure in the pose that is seen. A shoulder that was smooth with the arms straight down had a bump as soon as they hung naturally
- Cut clothes like a tailor. Two shapes pushed into each other show a dent wherever they meet; a sleeve that starts on the armhole of the shirt and leaves along its surface does not (`src/figure/sleeve.ts`)
- Blending the two shapes into one surface was tried: 1.5 s to make and ragged at the seam
- Feathers of a folding wing keep pointing backward while the bones turn (`layBack` in `redTail.ts`). Turned with the bones they opened a gap at the elbow
- The back of the hawk runs into the tail in one width; a body that tapers to a point lies on the tail like a spike and reads as a fault
- Person and hawk are never shown together. They used to overlap for part of the change, one body inside the other; now one shrinks away before the other opens, under the burst of feathers (`figure.test.ts`)
- Behind the hawk the camera keeps out of leaves as well as walls; on foot leaves do not push it (`viewpoint.ts`)
- Shape and feather picture are made in steps with a breath between them (`inSteps`). When something takes long, profile first: more than half of the body's time went into laying IOWA on the shirt, because every point searched the whole shirt
- The shadow is cast by rounded limbs as wide as the clothes, not as the bones (`bodyShade.ts`); `bodyShade.test.ts` compares its outline with the mesh from three directions of the sun, at most 10% missing or added
- Black cloth is not black. Dyed cotton throws back about 3% of the light, white cotton about 75%; the first shirt had 1.4% and swallowed every fold, the first white glowed in the sun. `cloth.test.ts` holds both limits
- Creases are drawn in the light, not in the shape (`cloth.ts`): a height per point of the resting body, so they stay on the cloth when it moves. The curve of a crease must be smooth at its top; a kink there looks like paper patches
- Every part says what it is made of (`worn`): skin, knit, shirt, shorts, print, shoe. A new part without it fails the test
- The face needs points where the mouth is. Points spread evenly round the head stand 5 mm apart and smear the lips; `denserInFront` puts them three times closer there
- Turn a new check off at the thing it checks. The first check for the arm passed without any muscle, the taper alone was enough

## Walking

`src/figure/gait.ts`; `gait.test.ts` holds it beside measured walkers.

- The first walk took 161 short steps a minute, and in the middle of every step the knee sprang from 9 to 35 degrees while the body fell 2 cm: the height of the body was a wave of its own, cut off wherever a leg did not reach the ground. That is what looked stiff
- The standing leg carries the body: its knee gives under the weight and straightens, the height follows from it, and three soft waves take out the corners. The free leg swings by joint angles and takes over the speed of thigh and knee at both ends
- Published hip angles are measured from the pelvis, which leans forward by itself. Against the upright the thigh swings about 25 to 30 degrees ahead and 10 to 20 behind; taking 30 and 10 as they stood made every search fail
- Shoes bend at the toes. A stiff sole put its tip into the ground at every push-off
- Elbow, wrist and shoulders follow the arm a little later each; all in one beat reads as a clockwork
- Numbers that hang together are searched, not turned one by one: let a script try them against the checks and look at the result
- The seat is one piece over both legs. Two tubes up to the waist show a slit and a shelf under the shirt

### Recorded from a person

A computed walk repeats one step for ever and stays a machine, however well it is measured. `src/figure/clips/walk.json` is four strides of a real person, from the [Open Motion Project by ACCAD/The Ohio State University](https://accad.osu.edu/research/motion-lab/system-data), CC BY 3.0: the name must stay with it, also on the page before it goes live.

- `pnpm motion:clip <recording.bvh> src/figure/clips/<name>.json` carries a recording over: lengths of our figure, floor made level, feet held to the ground, ends joined
- A foot stands when it moves back with the ground, not when it is low: recordings have a sloping floor
- `recordedWalk.ts` plays it by the distance covered and lengthens the stride with speed. `figure.html?beside` shows the computed and the recorded walk side by side
- Listen to the name of a file less than to its numbers: "quickwalk" was a slow, bent walk at 0.65 m/s

### Hands and joined surfaces

- A hand is one skin grown over finger bones (`flesh.ts`, `hand.ts`), not tubes stuck to a block. Bones of the same finger are joined without melting: melting adds flesh, so every joint swells
- Where two surfaces meet, the edge of one is laid on the other by calculation. Making one a little thicker or thinner only trades bumps for a seam
- The seat of the shorts is one surface with both legs (`shorts.ts`). A straight stripe is drawn in the shader, not by the corners of the mesh, which make it jagged

### Design: one body, everything else from it

Rings can be measured and still look like pipes: they do not know what a neck or a shoulder is. The base is one [MakeHuman](https://static.makehumancommunity.org/about/license.html) body (CC0), made through the MPFB add-on for Blender, which stays on the maker's computer.

**State on 2026-12-28: a first whole version is in the studio (`figure.html`), not yet accepted and not live.** A full-face helmet, built around the measured skull (`src/figure/futureHelmet.ts`, settings in `helmetStyle.ts`, sliders in the studio; what the user set there and copied is the style `campus`), replaces cap, shades and face. Two layers of cloth that lie on each other must follow the bones by one rule (`swaysAsOne` in `tools/humanBody.mjs`), or the inner one comes through the outer one in walking.

| Part | Worked out from the body how | Thrown away |
|---|---|---|
| Skin | As it leaves Blender. No point is moved or stretched | Laying it on the old joints |
| Joints | The marks inside the body. `JOINT`, `ASIDE`, `LEG` and `FOOT` become numbers read from it | The numbers written by hand |
| Resting pose | The arms and legs stay as the body stands in Blender, and the bones are bound there | The arms raised by 0.62 |
| Walk | The recording is carried over again to these lengths, feet held to the ground | The present `walk.json` |
| Skating, flying, jumping | The same poses, solved again for the new lengths; each is looked at | Numbers tried for the old arms |
| Socks, shoes | Socks are the skin of the calf, thicker. Shoes are formed around the foot | Rings around the old leg line |
| T-shirt, shorts | Cut around the body, wider than it, and let fall as cloth in Blender until they rest | `sleeve.ts`, `shorts.ts`, folds by formula |
| Cap, sunglasses | Laid on this skull, measured at the brow and the ears | The shift of 2.9 cm |
| Hands | The hands of the body; the curl of the fingers from a photo of a hanging hand | `hand.ts` and guessed curls |

Order, each step only after the one before passes: joints and resting pose, walk, socks and shoes, shorts, T-shirt, cap, the other movements, then weight and frames, then the campus.

Checks:

- `tools/humanBody.py` stops when a bone is not at its mark in the body
- `pnpm figure:fit` slices the limbs, standing and in 16 moments of walking. The limits for the arms are what the recorded person does: 12 degrees out as a rule, 19 at most
- `src/figure/proportions.test.ts` compares with 4,082 measured men, as before
- Not measured yet, to be added with the step they belong to: cloth against the trunk, shoe against foot, cap against skull, skating and flying. Until then they are looked at large, from the front, the side and the back

## Fingers

The fingers of the body are already bent by 16 to 56 degrees when it comes out of the generator. Bends added on top doubled at the knuckles, and from the front the hand was a stump. `BENDS` in `tools/humanBody.py` says how far each joint is bent in the end (estimated, not measured), and `proportions.test.ts` asks that the fingers hang. The skin of 2026-12-29 was joined with the clothes hung before it: hung again, the hands moved the shirt and tore its side. Since then the arms below the elbows hold no cloth in hanging (`without_hands`), as in the simulated walk.

## Girths

Lengths alone do not make a body: with the right lengths the leg above the knee was 33.5 cm around, where 4,082 men have 41.5 at this height, and the user saw sticks under wide shorts. `proportions.test.ts` now measures it. The thighs were also pressed flat down to the knee; they are pressed only from 0.6 m up. When the legs grow, the shorts must grow with them (ease at the hip, leg opening 63.5 cm as sold), or the cloth knots.

## Riding

`src/figure/ridingPosture.test.ts` keeps the person sitting back over the feet, folded at the hips with a straight back, palms neither up nor ahead. Before, the hips were 9 to 19 cm ahead of the ankles and the bend was in the waist. `src/figure/standingShirt.test.ts` asks for a gap one can see between cuff and side; that the sleeve is not joined to the side is not enough.

## Cloth in walking

Springs were tried twice and refused by the user: cloth that swings back looks like rubber. Cotton hardly stretches, hangs straight from the shoulders and stops at once; what looks alive are its folds, and those come only from a real solver. So the clothes are simulated once in Blender on the recorded walk and played back.

After changing the body, the clothes or `clips/walk.json`, make them again, in this order, with a folder for the work outside the repository:

1. `node tools/humanBody.mjs <dressed.json> src/figure/bodies <folder>/whole.json`
2. `node tools/clothPoses.mjs <folder>/whole.json <folder>`: the moving body for Blender, one folder each for `walk`, `kick` and `holds` (`src/figure/clothMoments.ts`)
3. `blender -b --python tools/clothMotion.py -- <folder>/walk`: walks twice, keeps the second round, stops when the cloth is torn away
4. `blender -b --python tools/clothCrossings.py -- <folder> walk`: counts what runs through what, and folds sharper than 60 degrees. With `still` at the end it looks at the draped clothes only
5. `node tools/clothPack.mjs <folder> src/figure/clips/cloth.json`: 30 shapes, and how far off they are. A clip without cloth is packed empty, and the clothes then follow the bones only

Walking, kicking, rolling, leaping and crouching are simulated (`walk`, `kick`, `holds`). Each held pose is a take of its own, reached from standing: one chain of poses carried every knot on to the next. The shirt meets the skin and, over the hips, a skin 14 mm thicker in place of the shorts: when it met the shorts themselves, every crumple of the hidden cloth came through.

### One table for the clothes

`pnpm clothes` is the judge of the clothes. It presses real keys in the real physics, takes what the game draws, and measures every move and the first 0.6 s of every change from one move to the next. `--pictures=<folder>` paints the worst moments, with what comes through in pink: look at them before believing a number.

| Fault | Whose work | Measured as |
|---|---|---|
| Body in itself | the pose | skin more than 5 mm inside the body that is outside when standing; where neighbours fold at a joint, flesh yields 30 mm |
| Arm in clothes | the pose | forearm or hand more than 2 mm inside the shirt or the shorts |
| Skin or shorts show | what is drawn (`layers.ts`) | area seen in front of the cloth that should cover it, with that cloth right beneath it; the worst of 24 views |
| Tail stands out | the simulation | share of the free hem behind that hangs more than 40 degrees from down |
| Ragged hem | the simulation | how much longer the hem is than the same hem evened out |
| Sleeve in side | the pose, then the simulation | share of the sleeve that is inside the side of the shirt |
| Cloth jumps | how moves are mixed | how much the step of a point against the body changes from one picture to the next: cloth may be quick, not sudden |

The clothes have an order: shirt before shorts before skin. Each point carries how far it is drawn behind its place (3 cm for a layer, fading out where the skin is bare), away from the eye, so that nothing moves in the picture and only the order changes. With the same cloth this took the shorts that show from 56 to 3 cm2. Pushing cloth outward move by move never ended, because mixing two clips brings the crossing back. `--without-layers` measures the cloth itself.

`--crouch=0.3` puts the person into the deepest crouch, where the belly runs into the thighs: it has to fail, or the measure has become too kind. No move in the game goes that deep.

**Open:** on the board slits of shorts up to 3.5 cm2 along the front hem, where the thigh is raised, and up to 0.5 cm2 of skin. Two ways out were tried and refused: pressing the shorts under the shirt drove them into the thigh, and lifting the shirt over the shorts made better numbers and a hem that looked torn. The table had no eye for a torn hem then; look at the pictures before believing a better number.

The limits are estimates, not measurements of real clothes. Each fault is put right in the one place named here; when the same fault stays after two attempts, look one row higher and turn no number further. The table does not see light and shade: patches under the arm that come from the sun are the work of `bodyShade.test.ts`.

`swungCloth.test.ts` fails when the cloth belongs to another body, jumps, or lets shorts or arms through the shirt or a thigh through the shorts. What went wrong on the way:

- A solver that throws cloth away has points on top of each other (cuts for stripes) or cloth pinched between arm and chest: merge the points, hold the pinched seams
- Clothes are cut from flat panels with sizes from shops (`tools/shirtPattern.py`, `tools/shortsPattern.py`), sewn on the body and hung by the solver. The flat cut stays the shape at rest, in motion too (`tools/clothStuff.py`). Clothes grown from the skin have no room for the seat and stick at the armpit
- Shorts size: [Urban Outfitters](https://www.urbanoutfitters.com/shop/standard-cloth-luxe-mesh-basketball-short) (inseam, leg opening), [Blue Ocean](https://www.walmart.com/ip/1126644372) (front and back rise). Shirt size: [Gildan](https://www.sanmar.com/p/60673/specSheetMeasurements), [about:blank](https://about---blank.com/products/box-t-shirt-white-sage). The curves of the seams are estimated
- Behind, cloth at the seat follows the pelvis, in front the thigh. Following the thigh all around flattened the seat on the board
- Where the body presses on itself (belly on thigh, arm on chest) the cloth has no place to be and knots. Those faces stop no cloth in the simulation; the waistband is held to the skin under it, not by its own bone shares
- Small zigzags all over the cloth come from too few steps of the solver, not from soft cloth: 30 steps instead of 10, then a stiffer bend and a softer push made real folds
- Thighs that run into each other in walking crumple the cloth between them. They are pressed flat inside the shorts, in `humanBody.mjs`, so that the simulated and the drawn legs are the same; pressed for the simulation only, the thighs showed through the shorts
- Hands and forearms are left out of the simulation, because they rubbed the shorts into folds. A hand can therefore touch the cloth without moving it
- Two layers need more room between them than the packing is off, or the inner one shows
- Cloth between two parts of the body needs 16 mm there, 4 mm for every gap and layer and some to spare. The thighs of the standing person leave 7 to 9 mm, so the shorts were squeezed until they burst and rode up to the hips, in some patterns and not in others. `pressing` in `clothStuff.py` finds skin that faces skin with less room than that; it stops no cloth, in hanging and in walking
- When cloth goes wrong at the same moment under every setting, look at the body and not at the cloth: the person who was recorded has thinner legs than ours, and our thighs passed through each other. The feet walk 1.5 cm further out each, and `legsApart.test.ts` keeps the legs from meeting
- Dark patches on the shorts and a bright line down the middle looked like a fault of the shadow and were not: the hung cloth is crinkled from thread to thread, finer than cloth of this kind folds, and flat light shows every crinkle. `clothNormals.ts` evens out the direction of light over a few centimetres; the shape stays, so nothing new runs through anything. `clothNormals.test.ts` keeps it
- A knot at both sides of the shirt's hem was there in the first frame, before any cloth had moved. Putting on drew the threads to their length and did not mind if they folded; the solver never opened such a fold again. Softer hems and rounder cuts changed nothing. Since then two triangles side by side may not close (`stays_open` in `tools/humanBody.py`), and `clothCrossings.py` counts sharp folds at the sides of the hem: 7 to 17% before, 0% after. When something is wrong in the last frame, look at the first
- Letters are held by the triangle of cloth under them, not by the nearest point
