import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { importSteadily } from "../assets/importSteadily";
import { requirePresent } from "../invariant";
import { picturesArrived, sharpen } from "../assets/loadPicture";
import type { Picture } from "../look/picture";
import type { Skies } from "../look/skies";
import { compileAhead } from "../look/warmUp";
import type { Look } from "../look/look";
import type { Travel } from "../walk/travel";
import type { Random, RandomStreams } from "../random";
import type { Viewpoint } from "../walk/viewpoint";
import type { CampusPlan } from "./campusPlan";
import type { Campus } from "./campusScene";
import { gatherAlike } from "./gathered";
import type { Gathering } from "./gathered";
import type { MapPackage } from "./mapPackage";
import { piecesOf } from "./parts";
import { createWhatStands } from "./whatStands";

const LEARNING_MS_PER_FRAME = 3;

type Source = Readonly<{ map: MapPackage; plan: CampusPlan; crafted: SchoolLandmarks; campus: Campus; picture: Picture; skies: Skies; travel: Travel; viewpoint: Viewpoint; look: () => Look; hasFigure: boolean; random: Random; streamOf: RandomStreams }>;
export type RestOfCampus = Readonly<{ grow: (milliseconds: number) => void; follow: (seconds: number) => void; showApart: () => void }>;

export function createRestOfCampus(source: Source): RestOfCampus {
  const { campus: { growth, grown }, picture: { renderer, scene, camera, composer }, skies, travel } = source;
  let isGrown = false;
  let moveFigure: ((seconds: number) => void) | undefined;
  let gathering: Gathering | undefined;
  const whatStands = createWhatStands(grown, source);
  whatStands.see();
  const standing = scene.children.filter((thing) => thing !== grown);
  void raiseFar(source).then((whole) => giveWeight(source, whole)).then(async () => {
    if (!source.hasFigure) return;
    const { joinFigure } = await importSteadily(() => import("../figure/joinFigure"));
    moveFigure = await joinFigure(source);
  });
  return {
    showApart: () => gathering?.showApart(),
    follow: (seconds) => {
      whatStands.learnFor(LEARNING_MS_PER_FRAME);
      gathering?.follow();
      moveFigure?.(seconds);
    },
    grow: (milliseconds) => {
      if (isGrown) return;
      growth.growFor(travel.spot(), milliseconds);
      whatStands.see();
      if (!growth.isDone()) return;
      isGrown = true;
      skies.atmosphere.drawShadowsAgain();
      gathering = gatherAlike([...standing, ...grown.children], { site: grown, prepare: (batch) => compileAhead(renderer, batch, { scene, camera, target: composer.renderTarget1 }) });
      void picturesArrived().then(() => { document.body.dataset["grown"] = "yes"; });
      void sharpenPictures(source);
    },
  };
}

async function raiseFar({ plan, crafted, campus: { growth }, streamOf }: Source): Promise<SchoolLandmarks> {
  if (crafted.rest === undefined) return crafted;
  const deliver = growth.awaitMore();
  const whole = await crafted.rest();
  const createFar = requirePresent(whole.createFar, "far buildings of a school that names the near ones");
  deliver(piecesOf("crafted buildings", await createFar(plan.summary.buildings, plan.terrain, streamOf)));
  return whole;
}

async function giveWeight({ plan, travel }: Source, crafted: SchoolLandmarks): Promise<void> {
  const { bodyOnCampus } = await importSteadily(() => import("../physics/bodyOnCampus"));
  travel.embody(await bodyOnCampus(plan.generated, { terrain: plan.underfoot, decks: plan.decks, crafted, signs: plan.signSpots, plants: crafted.plants, lamps: plan.lampSpots, topAt: plan.volumes.topAt, crowns: plan.crowns }));
  document.body.dataset["embodied"] = "yes";
}

async function sharpenPictures({ map: { sharpUrls }, campus: { ground, aerial }, skies }: Source): Promise<void> {
  await skies.prepareSunset();
  if (sharpUrls === undefined) return;
  await sharpen(ground.cover, sharpUrls.ground);
  await sharpen(aerial, sharpUrls.aerial);
  await sharpen(ground.surfaces, sharpUrls.roads);
  document.body.dataset["sharp"] = "yes";
}
