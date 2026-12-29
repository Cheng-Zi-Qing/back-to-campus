import type { Look } from "../look/look";
import { frontDoorOf } from "../world/buildings/frontDoor";
import type { CampusPlan } from "../world/campusPlan";
import type { MapPackage } from "../world/mapPackage";
import { withMemories } from "../world/memories";
import type { Memory } from "../world/memories";
import type { Viewpoint } from "../walk/viewpoint";
import { createAtlas } from "./atlas";
import { createCampusDrawing } from "./campusDrawing";
import type { CampusDrawing } from "./campusDrawing";
import { destinationsOf, facing, nearestFree, nearestNamed, spotBeforeSign } from "./destinations";
import type { Destination, Spot } from "./destinations";
import { goldBuildings } from "./goldBuildings";
import type { Speaker } from "./language";
import { MAP_STYLES } from "./mapStyle";
import { createMinimap } from "./minimap";
import { createMinimapZoom } from "./minimapZoom";
import { elementOn } from "./pageElements";

type Campus = Readonly<{ map: MapPackage; plan: CampusPlan; memories: readonly Memory[] }>;
type Walker = Readonly<{ viewpoint: Viewpoint; letGo: () => void; look: () => Look; speaker: Speaker }>;
export type Wayfinding = Readonly<{ openAtlas: () => void; isAtlasOpen: () => boolean; nameHere: () => string; follow: () => void }>;

export function createWayfinding({ map, plan, memories }: Campus, { viewpoint, letGo, look, speaker }: Walker): Wayfinding {
  const { summary } = map;
  const drawingNow = drawingsOf(map, look);
  const destinations = destinationsOf(withMemories(summary.places, memories), summary.buildings);
  const isTaken = (x: number, z: number): boolean => plan.walkWorld.isBlocked(x, z, Number.POSITIVE_INFINITY);

  function walkUpTo(wanted: Spot, target: Spot): void {
    const free = nearestFree(wanted, isTaken);
    if (free === undefined) return;
    const isSame = free.x === target.x && free.z === target.z;
    viewpoint.goTo({ ...free, heading: isSame ? viewpoint.pose().heading : facing(free, target), pitch: 0 });
  }

  function goToDestination(destination: Destination): void {
    const { place, street, middle } = destination;
    const own = summary.buildings.find(({ id }) => id === destination.buildingId);
    const door = own === undefined ? undefined : frontDoorOf(own, plan.terrain.heightAt);
    const arrival = spotBeforeSign([...plan.signSpots, ...(door === undefined ? [] : [door])], destination, { trees: plan.planted, isBlocked: isTaken });
    if (arrival !== undefined) return walkUpTo(arrival.stand, arrival.sign);
    return place === undefined ? walkUpTo(street ?? middle, middle) : viewpoint.goTo(place);
  }

  const atlas = createAtlas(elementOn<HTMLDialogElement>("#atlas"), { speaker, area: summary.areaMeters, drawingNow, destinations, gold: goldBuildings(summary.buildings) }, { goToDestination, goToSpot: (spot) => walkUpTo(spot, spot) });
  const minimapButton = elementOn("#minimap");
  const updateMinimap = createMinimap(minimapButton, drawingNow, { destinations, grounds: summary.grounds, reachNow: createMinimapZoom(minimapButton) });
  const openAtlas = (): void => {
    letGo();
    minimapButton.blur();
    atlas.toggle(viewpoint.pose());
  };
  minimapButton.addEventListener("click", openAtlas);
  return {
    openAtlas,
    isAtlasOpen: atlas.isOpen,
    nameHere: () => nearestNamed(destinations, viewpoint.position(), summary.grounds)?.name ?? "",
    follow: () => updateMinimap(viewpoint.pose()),
  };
}

function drawingsOf({ summary, terrain }: MapPackage, look: () => Look): () => CampusDrawing {
  const drawings = new Map<Look, CampusDrawing>();
  return () => {
    const known = drawings.get(look()) ?? createCampusDrawing(summary, { centimeters: terrain, style: MAP_STYLES[look()] });
    drawings.set(look(), known);
    return known;
  };
}
