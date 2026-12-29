# Sky, sun and shadows: the rules

Set by the user, 2026-12-24: clouds, sun and shadows must obey physics. Keep to the laws, and a departure from the real weather of that day does not feel wrong; break the laws, and however pretty, it looks fake.

Both the realistic and the drawn look keep these rules. A look changes only brushwork and color strength, never where the light comes from.

## Everything starts from the sun

There is only one sun, `visibleSun` in `src/atmosphere/weather.ts`. Everything below is computed from it; none writes its own direction or color.

| What you see | The law | How to check |
|---|---|---|
| Shadows | Fall on the side away from the sun; the lower the sun, the longer the shadow. The light's direction differs from the sun in the sky by no more than 3 degrees | `pnpm sky` |
| Shadows far away | Everything in the sun has a shadow at any distance. They never appear because one walks nearer: sharp ones within 95 m, softer ones to 800 m, one fading into the other (`src/atmosphere/sunShadows.ts`) | `pnpm shadows` |
| Sun | Sharp shadows on the ground mean the sun is not blocked, so clouds cannot cover it. Clouds thin and scatter as they drift near the sun | `pnpm sky` |
| Sunset cloud colors | Change continuously outward from the sun: cream yellow, orange, coral pink, purplish red, blue violet. One stretch of sky cannot have only one or two colors | `pnpm sky` (judges the drawn look only) |
| Light and dark on clouds | The edge toward the sun is bright and warm, the side away is dark and cool; when the sun is low, the bright edge is the lower rim toward the sun | Look at pictures |
| Sky | Bluest overhead, paler toward the horizon; the warm sunset colors are only on the horizon on the sun's side | Look at pictures |
| Haze | Fainter with distance, but at least 75% of color is kept beyond 500 m; the air is clearer and haze thinner higher up | `pnpm sky` |
| Reflections on water and leaves | Color and direction follow the same sun | Look at pictures |

**The sky reflected in windows is the sky overhead.** Ambient light and glass reflections are computed from the visible sky (`bakeLighting`), by day and at sunset alike, not from a separate photo. By day another cloudy low-sun sky was once used, and on a clear day the windows reflected a sunset. `pnpm sky` compares the colors of the two skies and reports a difference over 0.25; with `skyIntensity` at 1, the sky in a mirror is as bright as the sky seen. By day it is 0.5 since the light was set beside photos (`pnpm daylight`): the sky lights the shade and the mirrors with one number, and at 1 the shade was as bright as on a cloudy day. Windows mirror the sky at half its brightness until the glass is done (step 2 in [MATERIALS.md](MATERIALS.md)).

## A sunset should look like the photos

The limits come from the user's sunset photos, and `pnpm sky` checks them one by one.

| What you see | What it should look like | Limit |
|---|---|---|
| Ground (realistic) | The blue hour: dim, but lawns, trees and walls can be made out; street lamps and windows are the bright things. A phone exposes for the sky and presses the ground black (0.00 to 0.14 in the photos); the eye does not, so the photos set the sky and the clouds, not the ground | Brightness 0.09 to 0.4 of the sky's, near-black area no more than 30% |
| Ground (drawn look) | The look's shade has no detail, and pressed as dark as the photos it becomes solid black. Buildings and trees must be visible | Brightness 0.12 to 0.6 of the sky's (0.45 until 2026-12-29, when the user asked for lighter lawns), near-black area no more than a fifth |
| Walls (realistic) | Every building can be made out, also dark brick on the side away from the sunset. That side is lit by the sky and by light thrown back from the ground (`fill` in `weather.ts`) | At most 5% of the walls below 0.022 of white, judged by `pnpm facades`: brick at 0.028 can be read in a picture, at 0.013 it cannot |
| Sky right at the horizon | The air is thickest, even from left to right, with no visible stripes or blocks | Brightness varies by no more than 5% |
| Sun | Small and red, just touching the horizon | Altitude no more than 3.5 degrees |
| Sky | Orange only as a narrow strip on the horizon, turning blue quickly upward, not pinkish or grayish | Saturation near the sun at least 0.5; reddish clear sky above 20 degrees no more than a tenth |
| Clouds over the sunset (realistic) | Streaks lit from below: orange red low down, rose higher up, blue sky between them | 15% to 50% of the sky within 55 degrees of the sun and 5 to 35 degrees up is redder than blue (18% to 40% in seven of eight photos, 10% in one) |
| Clouds with their backs to the sun | Cloud bodies darker than the sky, blue violet; only the edge toward the sun burns | No brighter than the sky behind (judges the drawn look only) |

## Everything must be made out: `pnpm visibility <school> [folder]`

`pnpm sky` looks at one spot. This check stands at places 320 m apart, looks north, west, south and east in both looks, by day and at sunset, and judges what stands under the sky. `LOOK=drawn TIME=sunset` looks at one kind only; with a folder it keeps the darkest pictures.

- Lightness below 18 (CIELAB) counts as too dark to make out: at most 30% of a view in the drawn look, 40% in the realistic one
- The middle view must reach a lightness of 40 by day and, at sunset, 25 in the drawn look and 18 in the realistic one. The 25 comes from the user, who found the drawn sunset too dark on 2026-12-28 when it stood at 23.8
- The fill light of the drawn sunset was then turned toward walls and shade, and lawns and sky were raised together (`weather.ts`)
- 14 views of the realistic sunset failed on 2026-12-28, mostly lawn without lamps close to the camera. The lamps and the sky were not the cause but the grass, see "Light through the blades" in `GROUND.md`; none fail since

## Cloud shapes may vary, the laws may not

- Cloud positions differ on each visit, computed from the visit time, and do not jump within one visit
- Flatter, denser and smaller toward the horizon; edges thin and translucent, middles thick and dark
- The gray haze at the horizon is not cloud. It is also whitish in photos, and can be told apart only by comparing with clear sky at the same height, not by one fixed color limit
- Hand-drawn clouds are painted from `sunny_cumulus.jpg` (`factory/sky_pictures.py`), only smeared lightly once, without filling gaps or outlining; with gaps filled and hard edges cut, clouds look like potatoes
- All clouds drift in the same direction

## There is only one wind

The wind direction is written only in `WIND_TOWARD` in `src/atmosphere/prevailingWind.ts`; it now blows from slightly north of west (`guessed`, that day's weather records were not checked). Grass, trees, water, clouds and wind sound all follow it.

| What you see or hear | The law | How to check |
|---|---|---|
| Grass leaning, leaves leaning, grass waves, gusts in trees | In the same direction, differing by no more than 45 degrees | `pnpm wind` |
| Waves on river and lake | Travel with the wind; the several wave layers may differ by twenty or thirty degrees | `pnpm wind` |
| Clouds | Never against the wind, never turning back. Realistic clouds fade out after drifting 20 degrees and are replaced by a layer starting over | `pnpm wind` |
| Gusts | Strong, medium and weak at random, at irregular intervals; grass, trees and sound rise and fall together (`breeze.ts`) | Tests |
| Wind sound | Soft, no sudden loudening, no hissing; the limit is the volume the user approved | `pnpm wind` |

For anything newly added that the wind moves, write its direction into `src/atmosphere/windMoves.ts`, so the check can see it.

## Order of changes

1. First run `pnpm sky <school>` (about 35 seconds). If it does not report the fault the user described, first add a check that does
2. Change the numbers in `weather.ts` (the drawn look keeps its own light in `drawn.ownLight`); if that is not enough, change the shader (drawn look `src/look/drawnSky.ts`, realistic `src/atmosphere/photographedSky.ts`)
3. Look at pictures: toward the sun, away from it, both sides, looking up, looking down from the air, on both clear day and sunset
4. Run `pnpm sky` again, `pnpm daylight` ([MATERIALS.md](MATERIALS.md)), `pnpm facades` (about a minute) and `pnpm floodlights` after changing light, and `pnpm wind` too if you touched the wind; it is done only when they pass

## Known deviations

- Clouds in the realistic look come from real photos; their light and color were lit by the sun of the day in the photo. The clouds only move back and forth within 10 degrees, and the tool cannot tell cloud from sky, so it does not judge cloud color
- Light and dark on clear-day clouds in the drawn look also come from a photo. The clouds keep drifting one way, and after drifting far the bright side no longer faces the sun squarely. The clear-day sun is high, so it hardly shows; to be more accurate, recompute by sun direction as for sunset
- The clouds are one whole sky picture rotating around the viewer, not translating. Looking toward the sun, it agrees with the wind direction; with your back to the sun, clouds move the opposite way
- At sunset the light on the ground is 2 degrees higher than the sun you see, so that shadows do not stretch across the whole street

## Floodlights

Floodlights are optional; without them the lamps stay dark. A school gives its stadium lights as `floodlights` in its landmarks: where a bank of lamps hangs, what it aims at and how far it reaches. Join neighbouring banks into one light, because each one costs time on every surface of the campus; two opposite ones are enough for a stadium. They cast no shadows, so end the reach before the street outside. Lamp faces use the material `floodLamp` and glow together with the light. Only light masts that a photo or a source shows.
