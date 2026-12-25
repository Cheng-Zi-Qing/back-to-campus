# How a body moves on the campus

What you see must also be what you feel: a trunk stops you, a kerb is a step, a wall is too high, a slope costs breath. Buildings and ground are made elsewhere; this page is about the body that walks among them.

## Rules

| Part | Real | In the campus |
|---|---|---|
| Pace | 1.2 to 2.2 m/s on foot, about 6 m/s running | Weight: speed grows and fades, never jumps |
| Up | A step of at most 0.35 m | Kerbs and stairs are walked, higher edges are jumped or walked around |
| Slope | Slower uphill, no foothold above 50 degrees | The same |
| Down | 9.81 m/s2, 3 m in 0.78 s | The same, with a dip of the eyes on landing |
| Jump | 0.25 to 0.7 m | A short press of the space bar; holding it still flies |
| Things | Trunks, lamp posts, columns, walls, railings, benches | A solid for each, made from the map package and the landmark files, never placed by hand a second time |
| Water | Wading gets slower with depth | The same |

- **Shapes come from the data.** One list of solids for every school; if something can be walked through, its shape is missing in that list
- **Never lock anyone in.** A solid that is a little wrong is worse than none if it closes a path: the way from the start to every named place must be open
- **Only what is near is computed.** The rest of the campus costs nothing
- **The same input gives the same path**, so the check can walk for an hour in seconds

## The check

`pnpm physics <school>` (about a quarter of a minute, no browser) sends a body through the campus:

1. Pushes against trees and every lamp from 2.5 m away
2. Measures pace, stopping, a jump and a fall
3. Walks against the edges of decks 0.5 to 1.4 m high, and up slopes over 55 degrees
4. Runs all the walks that lead to the named places, going around what is in the way, and reports where it gets stuck
5. Measures the time of one tick

The first run, on a point that slid over the ground, failed in ten ways: 235 of 235 trees and 27 of 27 lamps walked through, 57 of 120 edges climbed at once, 104 of 120 slopes walked up, 15 places to get stuck.
