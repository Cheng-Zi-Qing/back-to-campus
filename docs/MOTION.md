# One model for all movement

**Agreed with the user on 2026-12-27.** Being built in the order at the end of this page.

## Why

Single faults kept coming back in new places: a jump that became a flight, feet 39 cm inside the football field, a camera that shook while climbing. They have the same causes.

| Cause today | Where | What one sees |
|---|---|---|
| Which way one moves is decided in three places | `travel.ts` (`isFlying`, `heldUp`), `stride.ts` (`isRiding`), `movement.ts` (shares) | A jump becomes a flight; the pose lags behind or runs ahead |
| One key means two things, told apart by time | `travel.ts` | Whether one jumps or flies is luck |
| Three grounds: what is drawn, `surfaceAt`, the solids of the engine | landmarks, `surface.ts`, `campusBody.ts` | Feet in the turf |
| Two bodies: a capsule on foot, a point with four feelers in flight | `campusBody.ts`, `flyer.ts` | Other walls in flight than on foot; wings through walls |
| Changing the way throws the speed away (`place` sets the stride to `STILL`) | `campusBody.ts` | Landing at 45 m/s stops dead |
| Speeds and limits in four files | `BOARD`, `PACE`, `JET`, `flyer.ts` | Tuning one breaks the feel of another |

## The chain

```
keys → intent → movement state → body → pose, camera, effects, sound
                      ↑             |
                      └── contact ──┘
```

Everything runs in one direction. Only the movement state decides which way one moves. Pose, camera, dust and shadow read it and never decide anything.

- **Intent**: what is wanted, without keys or times: direction, gaze, `fast`, `jump`, `transform`, `rise`, `sink`
- **State**: `way`, position, velocity, seconds in this way, phase of step or kick
- **Contact**: what the body touched: ground and its height, slope, material, wall, water depth, speed of landing

The next state is a pure function of state, intent, contact and seconds. The same input always gives the same path.

## The five ways

| Way | Speed | Gathers speed | Turns | Ends when |
|---|---|---|---|---|
| **Foot** | 1.9 m/s | at once | on the spot | fast, jump, edge, transform, deep water |
| **Board** | up to 13 m/s on hard ground, 6 on grass and ballast, 18 downhill | 10 m/s in 3 s, kick by kick | grip 9 m/s2: 19 m radius at 13 m/s | slower than walking and not fast, too steep, water, jump, edge, transform |
| **Air** | what one brought along | gravity only, a little steering | a little | touching the ground, transform |
| **Hawk** | 9 m/s, fast 45 | thrust against air | banks into the turn | touching the ground while sinking, transform; a roof is ground too |
| **Water** | slower with depth | slowly | on the spot | shallow ground, transform |

## The changes between them

Nothing else is allowed, and a test walks through every pair.

| From → to | Caused by | Speed | What one sees |
|---|---|---|---|
| Foot → Board | fast, ground less steep than 5%, dry | kept | one step, the board drops, the first kick |
| Board → Foot | fast released and rolled out, or braked below 2.5 m/s | kept | a foot goes down, the board is picked up |
| Foot, Board → Air | jump, or the ground ends | kept, a jump adds 2.95 m/s up | push off; on the board the board comes along |
| Air → Foot, Board | touching the ground | sideways kept, downward taken by the knees | as deep as the fall was hard |
| Foot, Board, Air, Water → Hawk | transform | kept, lift 4.2 m/s is added from the ground | crouch, jump, wings open |
| Hawk → Foot | touching the ground while sinking, below 3 m/s | kept | wings brake, feet forward, one step |
| Hawk → Board | touching the ground at 3 to 13 m/s | kept; faster than 13 it skims the ground and brakes with the wings first | lands rolling |
| Hawk → Air | transform again | kept | falls as a person, and can change back |
| Hawk over water | coming down on it | kept | Skims the surface, stays a hawk; only E turns it into a person, who falls in |
| Foot, Board, Air → Water | deeper than 0.1 m on the board, 0.6 m on foot | slowed by the water | the board is picked up; one wades |

## Keys

| Key | On the ground | As a hawk |
|---|---|---|
| W A S D, gaze | direction | direction |
| Shift | the board | fast |
| Space | jump, nothing else | up |
| C | | down, and landing |
| E | become a hawk | become a person again |

## The board, case by case

| Case | What happens |
|---|---|
| Shift without W | Nothing: a board is for going somewhere |
| Shift and W | Gets on, kicks. The kicks end at 13 m/s; downhill the slope may go on to 18 |
| W let go, Shift held | Rolls on, straight ahead, and out within 9 s. One may look around without steering |
| Shift let go | A foot brakes, hardest with no key held: from full speed one stands within 2.5 s, also down a ramp. With W it brakes to walking pace. Below 2.5 m/s one steps off |
| S | Brakes hard; at a standstill one steps off, and only then walks backward |
| A, D, or turning the gaze with W | Carves. The turn is as tight as the grip allows, at walking pace at most 4 rad/s |
| Gaze far to the side or behind, with W | Brakes into the turn first, then kicks again: nobody turns around at 13 m/s |
| In a turn | No kick: both feet are needed on the board |
| Uphill | Each kick brings less; slower than walking on more than 10% means stepping off and carrying it |
| Kerb up, to 0.2 m | From 3 m/s one hops up and pays for the height in speed; slower, one steps off and walks up |
| Stairs up | More than 0.28 m gained on steps, one after the other, means stairs: one gets off and walks |
| Kerb or stairs down | Slowly, one rolls down; faster than 3 m/s one leaves the edge, flies as far as the speed carries, and lands rolling |
| Jump | The board comes along; speed is kept |
| Hard landing, over 6 m/s downward | Off the board, onto the feet |
| Wall, tree, lamp | The speed into it is lost, the speed along it is kept. More than 4 m/s lost: off the board |
| Pressed against a wall | Stays on foot, no getting on and off |
| Grass, ballast | The small wheels sink in: about half the speed, 5 m to roll out; coming from paving at full speed one is slowed within a second, not thrown. Felt with and without a key held |
| Water | Deeper than 0.1 m: off the board |
| Becoming a hawk | The board is gone and the speed is kept; landing fast, it is there again |

A way chosen by the ground, not by a key, lasts at least 0.25 s before the next, so nobody hops on and off.

## Rules that always hold

1. **A jump never becomes a flight by itself.** Flight has its own key
2. **Speed is continuous.** No change may alter it by more than the strongest push of that way allows; only a wall may
3. **One ground.** The feet stand within 2 cm of what is drawn. Who draws a surface also hands it over as ground
4. **One body.** The same solids stop one on foot, on the board and in flight; the hawk is a wider body that folds its wings where there is no room: a ball around its chest, 0.7 m wide in the open, smaller beside a wall it was already close to, and pushed back out from there. The crowns of trees stop only the hawk; whoever turns into one among leaves can leave them freely
5. **A way lasts at least 0.2 s**, so nothing flickers at an edge
6. **The pose follows the state.** Feet on the ground do not slide, the lean comes from the sideways push
7. **The camera follows the body** and never shakes: no jolt between two pictures that the body did not make
8. **All numbers of movement stand in one file**

## The check

Unit tests in `src/motion/` try every pair of ways and hundreds of random moments. `pnpm motion <school>` presses random keys at real places, `pnpm footing <school>` compares the drawn ground with the feet. Together they cover:

- every pair of ways, allowed and not allowed
- hundreds of random key sequences, among them short, long and repeated presses: rules 1, 2, 4, 5 and 7
- the drawn ground against the feet over the whole campus: rule 3 (`pnpm footing`)
- time to reach speed, stopping distance, turning radius, height of a jump against the tables above

## Built as

| Part | File |
|---|---|
| All numbers | `src/motion/limits.ts` |
| Table of ways | `src/motion/ways.ts` |
| Speed in each way | `src/motion/motion.ts`, `board.ts`, `hawk.ts` |
| Body, walls, roofs, water | `src/physics/campusBody.ts` |
| Pose, board, hawk, effects | `src/figure/` |

## Order

1. The check, failing
2. One ground: Kinnick field and whatever else the check finds
3. The state and its table, in `src/motion/`; `travel.ts`, `stride.ts` and `jetPack.ts` go into it
4. One body, in flight too
5. Pose and camera read the state; crouch, take-off, landing and stepping on and off the board get their own poses
6. The user tries it on localhost, numbers are tuned in the one file
7. PHYSICS.md and FIGURE.md are rewritten, old code is removed
