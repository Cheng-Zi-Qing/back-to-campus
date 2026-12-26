import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { picturesArrived, sharpen } from "../assets/loadPicture";
import type { Picture } from "../look/picture";
import type { Skies } from "../look/skies";
import { compileAhead } from "../look/warmUp";
import type { Travel } from "../walk/travel";
import type { CampusPlan } from "./campusPlan";
import type { Campus } from "./campusScene";
import { gatherAlike } from "./gathered";
import type { Gathering } from "./gathered";
import type { MapPackage } from "./mapPackage";

type Source = Readonly<{ map: MapPackage; plan: CampusPlan; crafted: SchoolLandmarks; campus: Campus; picture: Picture; skies: Skies; travel: Travel }>;
export type RestOfCampus = Readonly<{ grow: (milliseconds: number) => void; follow: () => void; showApart: () => void }>;

export function createRestOfCampus(source: Source): RestOfCampus {
  const { campus: { growth, grown }, picture: { renderer, scene, camera, composer }, skies, travel } = source;
  let isGrown = false;
  let gathering: Gathering | undefined;
  return {
    showApart: () => gathering?.showApart(),
    follow: () => gathering?.follow(),
    grow: (milliseconds) => {
      if (isGrown) return;
      growth.growFor(travel.spot(), milliseconds);
      if (!growth.isDone()) return;
      isGrown = true;
      skies.atmosphere.drawFarShadowsAgain();
      gathering = gatherAlike([...scene.children.filter((thing) => thing !== grown), ...grown.children], { site: grown, prepare: (batch) => compileAhead(renderer, batch, { scene, camera, target: composer.renderTarget1 }) });
      void picturesArrived().then(() => { document.body.dataset["grown"] = "yes"; });
      void giveWeight(source);
      void sharpenPictures(source);
    },
  };
}

async function giveWeight({ plan, crafted, travel }: Source): Promise<void> {
  const { bodyOnCampus } = await import("../physics/bodyOnCampus");
  travel.embody(await bodyOnCampus(plan.generated, { terrain: plan.terrain, decks: plan.decks, crafted, signs: plan.signSpots, plants: crafted.plants, lamps: plan.lampSpots }));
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
