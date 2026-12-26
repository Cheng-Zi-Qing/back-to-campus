# Water: the rules

Set with the user, 2026-12-24, after the river looked like soil from above. Water is not a colored surface: what you see is the sky mirrored in it plus the light that comes back out of the water body, and the angle of view decides how much of each. Both the realistic and the drawn look keep these rules.

## What the eye sees

| Where you look | The law | How to check |
|---|---|---|
| Straight down (from a bridge, from the air) | Almost no mirror: you see the water body. Its color is the one in the aerial image, which was also taken straight down | `pnpm water` compares the two at open spots |
| The water body | Even. Silt is mixed through a river, so the aerial shows one color with no patches tens of meters wide. Large patches read as soil. Only shallows, shadows of the bank and wind streaks may change it | `pnpm water` compares the unevenness with the aerial's |
| Flat across the water, far away | Mostly mirror: the far water takes the color of the sky and of what stands on the far bank; the nearer and steeper, the more water body shows through. The change is gradual | `pnpm water`: far water is at least 40% of the way from the body color to the sky |
| The far bank | Trees, banks and buildings stand in the water upside down. Where the bank is clearly darker than the sky, the water before it is nearer to the bank than to the sky | `pnpm water` looks across the river from two meters above it |
| Ripples | Fine and small on a river, they only break up the mirror; they do not change the color of the body. They travel with the one wind, see [SKY.md](SKY.md) | `pnpm wind` |
| Sun glitter | Only on water the sun shines on. A low sun stands behind the trees of the far bank, then there is no glitter, however bright the sky is. Where it does shine: a broken path toward you, never a white patch that glows over the bank | `pnpm water` at sunset, looking toward the sun |
| Clouds in the water | The color of the cloud above, darker and softer. A bright orange cloud that is only made darker turns blood red on the screen, because the screen had bleached it in the sky | `pnpm water` compares the water with the piece of sky it mirrors |

## Where the numbers come from

- **The body color is measured, not picked by eye.** `pnpm water <school>` prints the aerial's color at each open spot; the school's `water` colors in `school.json` are set so that the picture from above matches it. Do not copy a color from a photo taken flat across the water: that is mostly sky
- **The aerial is the answer for the look from above, Street View from a bridge for the look across.** Save what you saw, with place, direction and date, in `schools/<school>/golden/water.json`
- The aerial was taken on one day. After rain a river is browner, in a dry autumn greener; keep to the aerial unless the user remembers it otherwise, and then write that down as the reason

## Order of changes

1. `pnpm water <school>` with `pnpm dev --port 5199` running (about 2 minutes; day and sunset run side by side). If it does not report the fault you see, add the check first
2. Change the school's `water` colors; if that is not enough, the shared shading in `src/world/riverSurface.ts`, `lakeSurface.ts` and `waterShading.ts`
3. Look at pictures: straight down, from a bank, along the water from low down, by day and at sunset, in both looks
4. `pnpm water`, `pnpm sky` and `pnpm wind` must pass

The helpers for looking from above and reading the aerial are shared with the lawn check in `tools/fromAbove.mjs`.

## Known deviations

- The check finds its spots where water is at least 60 m wide; ponds and narrow streams are not judged
- It judges the realistic look only. Buildings and trees that hide the sun are taken as solid, so sun that comes through a crown is not expected
- The aerial patch is 40 m across and the picture from 60 m up is a little larger; the unevenness of the two is compared as if they were the same size
- The low sun is followed over the map only (`src/world/sunOnWater.ts`). Nothing stands beyond the edge of the map, so water near its west edge gets sun it may not have in reality
- The colors of clouds are compared only where both the water and the sky are colorful; on a dark river few places are left, so look at pictures as well. Where the sun is seen its glitter tints the water and the hue may be reported wrongly
- Lake (`nu`): by day the body is 15 to 29 degrees too green from above and blotched by waves; beside a hidden sunset one view is 17 degrees off
