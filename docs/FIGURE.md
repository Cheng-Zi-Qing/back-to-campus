# The figure: person, skateboard, hawk

Agreed with the user on 2026-12-26 and 27: a figure made in code, seen from behind (B goes back to the eyes), in a loose fan tee, shorts and helmet in black and gold. Going fast is done on a skateboard, flying as a red-tailed hawk. How one moves and changes between them is in [MOTION.md](MOTION.md); this page is about what one sees.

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
