import type { Atmosphere } from "../atmosphere/atmosphere";

type Shadows = Pick<Atmosphere, "drawShadowsAlways">;
type Tools = Readonly<Record<string, (...asked: never[]) => unknown>>;

export function withFreshShadows<Kit extends Tools>(kit: Kit, { drawShadowsAlways }: Shadows): Kit {
  const fresh = (tool: Tools[string]): Tools[string] => (...asked) => {
    drawShadowsAlways(true);
    try {
      return tool(...asked);
    } finally {
      drawShadowsAlways(false);
    }
  };
  return Object.fromEntries(Object.entries(kit).map(([name, tool]) => [name, fresh(tool)])) as Kit;
}
