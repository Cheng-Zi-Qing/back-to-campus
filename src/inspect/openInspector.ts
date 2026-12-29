import type { Object3D } from "three";
import type { SchoolLandmarks } from "../app/schoolLandmarks";
import type { Picture } from "../look/picture";
import type { Skies } from "../look/skies";
import type { Viewpoint } from "../walk/viewpoint";
import { blocksWalkers } from "../world/buildings/raised";
import type { CampusPlan } from "../world/campusPlan";
import type { Campus } from "../world/campusScene";
import { partOf } from "../world/parts";
import type { RestOfCampus } from "../world/restOfCampus";
import { createEffects } from "./effects";
import { withFreshShadows } from "./freshShadows";
import { createInspector } from "./inspector";
import type { Inspector } from "./inspector";
import { createPaneMarks } from "./paneMarks";
import { createSunSwitch } from "./sunSwitch";

const TRIED_WAYS: ReadonlySet<string> = new Set(["footway", "path", "steps", "pedestrian", "cycleway", "service"]);

type Open = Readonly<{ plan: CampusPlan; crafted: SchoolLandmarks; campus: Campus; picture: Picture; skies: Skies; rest: RestOfCampus; viewpoint: Viewpoint }>;

export function openInspector({ plan, crafted, campus, picture, skies, rest, viewpoint }: Open): Inspector {
  const { summary } = plan;
  const { atmosphere } = skies;
  const { ground, growth, grown, builtOnce, planner, water, trees, signs } = campus;
  const { renderer, scene, camera, composer, occlusion, withoutOcclusion, shafts, bloom, smoothEdges, drawnGrade } = picture;
  const standing = summary.buildings.filter(blocksWalkers);
  return withFreshShadows(createInspector({
    renderer, scene, camera, terrain: plan.filled, underfoot: plan.underfoot, world: plan.walkWorld, growAround: growth.growWithin,
    solids: new Set<Object3D>([...builtOnce, grown, water.mesh]), boards: [signs.group], covers: [trees], decks: [...plan.decks, ...crafted.decks],
    walls: [...standing.filter(({ id }) => !crafted.withOwnWalls.has(id)).map(({ ring }) => ring), ...crafted.walls],
    buildings: standing.map(({ ring }) => ring), trees: plan.planted, lamps: plan.lampSpots, signs: plan.signSpots, waterLevel: summary.waterLevel,
    walks: plan.generated.lines.filter(({ kind, tunnel }) => TRIED_WAYS.has(kind) && !tunnel),
    standAt: viewpoint.standAt, draw: picture.draw,
    showWhole: () => { planner.showWhole(); ground.blades.showWhole(); rest.showApart(); },
    effects: createEffects({ renderer, composer, occlusion, withoutOcclusion, passes: { "sun shafts": shafts.pass, bloom, "smooth edges": smoothEdges, "drawn grade": drawnGrade } }),
    thingsOf: (part) => [...scene.children, ...grown.children].filter((thing) => partOf(thing) === part),
    sun: atmosphere.visibleSun, light: atmosphere.lightDirection, blow: skies.blow, shadeAround: atmosphere.update,
    shineSun: createSunSwitch(atmosphere.sun), markPanes: createPaneMarks(scene, bloom),
  }), atmosphere);
}
