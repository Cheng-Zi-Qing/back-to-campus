import { Mesh, Vector3 } from "three";
import type { Object3D } from "three";
import { dressIn } from "../look/dressing";
import type { Look } from "../look/look";
import type { Picture } from "../look/picture";
import type { Skies } from "../look/skies";
import { compileAhead } from "../look/warmUp";
import type { Travel } from "../walk/travel";
import type { Viewpoint } from "../walk/viewpoint";
import type { CampusPlan } from "../world/campusPlan";
import type { Campus } from "../world/campusScene";
import type { Random } from "../random";
import { inSteps } from "../app/breathe";
import { bodySteps, createBody } from "./body";
import { atlasSteps, drawFeatherAtlas } from "./featherAtlas";
import { createFigure } from "./figure";
import { createRedTail } from "./redTail";
import { createLoose } from "./flying";
import { washBelow } from "./downwash";
import { WING_REACH } from "./soar";
import { createUnderfoot } from "./underfoot";
import type { Underfoot } from "./underfoot";

type Stage = Readonly<{ plan: CampusPlan; campus: Campus; picture: Picture; skies: Skies; travel: Travel; viewpoint: Viewpoint; look: () => Look; random: Random }>;

const SEEN = 0;
const ONLY_IN_THE_MIRROR = 1;
const TOO_NEAR_TO_SEE = 0.75;
const WINGS_AT = 1.15;
const WING_POWER = 0.4;
const WINGS_FELT = [0, 1.1] as const;
const LOOKS_AHEAD_SECONDS = 0.18;
const HOLDS_WHEELS: ReadonlySet<Underfoot> = new Set(["lawn", "ballast"]);
const FELT = WING_REACH.spread + 0.35;

export async function joinFigure({ plan, campus, picture: { renderer, scene, camera, composer }, skies, travel, viewpoint, look, random }: Stage): Promise<(seconds: number) => void> {
  const [parts, tiles] = [await inSteps(bodySteps()), await inSteps(atlasSteps())];
  const [body] = await inSteps([() => createBody(undefined, parts === undefined ? {} : { parts })]);
  const [bird] = await inSteps([() => createRedTail(drawFeatherAtlas(tiles))]);
  const figure = createFigure(travel.groundUnder, { ...(body && { body }), ...(bird && { bird }) });
  const loose = createLoose(random);
  const underfoot = createUnderfoot(plan, campus.ground.cover);
  travel.feelGrass(({ x, y, z }) => HOLDS_WHEELS.has(underfoot(x, z, y)));
  dressIn(look(), figure.group);
  await compileAhead(renderer, figure.group, { scene, camera, target: composer.renderTarget1 });
  await compileAhead(renderer, loose.mesh, { scene, camera, target: composer.renderTarget1 });
  scene.add(figure.group, loose.mesh);
  const showOn = (layer: number): void => figure.group.traverse((part) => part.layers.set(layer));
  showInMirror(campus.water.mesh, { before: () => showOn(SEEN), after: () => showOn(layerNow()) });
  const layerNow = (): number => (viewpoint.away() < TOO_NEAR_TO_SEE ? ONLY_IN_THE_MIRROR : SEEN);
  viewpoint.stepBack(true);
  document.body.dataset["figure"] = "yes";
  document.querySelector("#view")?.removeAttribute("disabled");

  function stirUp(power: number, seconds: number): void {
    const { x, y, z } = travel.spot();
    const ground = Math.max(plan.summary.waterLevel, plan.walkWorld.surfaceAt(x, z, y));
    const wash = washBelow({ height: y - ground, power: power * WING_POWER });
    const below = underfoot(x, z, ground);
    campus.ground.blades.wash.set(x, z, below === "lawn" ? wash.strength : 0, wash.radius);
    campus.water.wash.set(x, z, below === "water" ? wash.strength : 0, wash.radius);
    loose.blast({ at: new Vector3(x, ground, z), wash, underfoot: below, seconds });
    const { way, isGrounded, velocity } = travel.motion();
    if (way === "board" && isGrounded) loose.roll({ at: new Vector3(x, y, z), velocity: new Vector3(velocity.x, 0, velocity.z), underfoot: below, seconds });
    loose.advance(seconds);
  }

  function roomForWings(heading: number, speed: number): number {
    const { x, y, z } = travel.spot();
    const chest = { x, y: y + WINGS_AT, z };
    return Math.min(...[-1, 1].flatMap((side) => [...WINGS_FELT, speed * LOOKS_AHEAD_SECONDS].map((ahead) => {
      const [out, front] = [side * FELT, ahead];
      const tip = { x: x + Math.cos(heading) * out - Math.sin(heading) * front, y: chest.y, z: z - Math.sin(heading) * out - Math.cos(heading) * front };
      const beside = { x: x - Math.sin(heading) * front, y: chest.y, z: z - Math.cos(heading) * front };
      return travel.clearShare(chest, beside, { leaves: true }) < 1 ? travel.clearShare(chest, tip, { leaves: true }) * FELT : travel.clearShare(beside, tip, { leaves: true }) * FELT;
    })));
  }

  return (seconds) => {
    showOn(layerNow());
    const { heading } = viewpoint.pose();
    const motion = travel.motion();
    const { press } = figure.follow({ motion, spot: travel.spot(), heading, seconds, ...(motion.way === "hawk" ? { room: roomForWings(heading, Math.hypot(motion.velocity.x, motion.velocity.z)) } : {}) }, skies.atmosphere.sun);
    stirUp(press, seconds);
  };
}

function showInMirror(water: Object3D, { before, after }: Readonly<{ before: () => void; after: () => void }>): void {
  if (!(water instanceof Mesh)) return;
  const drawMirror = water.onBeforeRender;
  water.onBeforeRender = (...picture) => {
    before();
    drawMirror.apply(water, picture);
    after();
  };
}
