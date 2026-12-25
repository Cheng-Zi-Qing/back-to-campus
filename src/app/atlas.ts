import { requirePresent } from "../invariant";
import type { Area } from "../world/mapPackage";
import { drawArrow, fitCanvas } from "./campusDrawing";
import type { CampusDrawing, Standing } from "./campusDrawing";
import { findDestinations } from "./destinations";
import type { Destination, Spot } from "./destinations";
import { goldBuildingAt } from "./goldBuildings";
import type { GoldBuilding } from "./goldBuildings";
import { fitArea, placeLabels, toScreen, toSpot, zoomAt } from "./mapView";
import type { MapStyle } from "./mapStyle";
import type { Language, Speaker } from "./language";
import type { MapView, ScreenPoint, Size } from "./mapView";

const OPENING_SCALE = 0.62;
const DEEPEST_SCALE = 6;
const BUILDING_NAMES_SCALE = 1.3;
const CLICK_SLACK_PIXELS = 5;
const MARKER_REACH_PIXELS = 14;
const MARKER_RADIUS = 4.5;
const DIAMOND = [[0, -1.35], [1.35, 0], [0, 1.35], [-1.35, 0]] as const;
const LABEL_HEIGHT = 17;
const LABEL_GAP = 7;
const WHEEL_SPEED = 0.0016;

export type AtlasActions = Readonly<{ goToDestination: (destination: Destination) => void; goToSpot: (spot: Spot) => void }>;
type Choice = Readonly<{ destination: Destination }> | Readonly<{ spot: Spot }>;
type AtlasSource = Readonly<{ speaker: Speaker; area: Area; drawingNow: () => CampusDrawing; destinations: readonly Destination[]; gold: readonly GoldBuilding[] }>;
export type Atlas = Readonly<{ toggle: (standing: Standing) => void; isOpen: () => boolean }>;

export function createAtlas(dialog: HTMLDialogElement, { speaker, area, drawingNow, destinations, gold }: AtlasSource, { goToDestination, goToSpot }: AtlasActions): Atlas {
  const find = <Kind extends Element>(selector: string): Kind => requirePresent(dialog.querySelector<Kind>(selector), selector);
  const [canvas, search, list] = [find<HTMLCanvasElement>("#atlas-map"), find<HTMLInputElement>("#search"), find<HTMLElement>("#places")];
  let view: MapView = { x: 0, z: 0, scale: OPENING_SCALE };
  let standing: Standing = { x: 0, z: 0, heading: 0 };
  let pressed: ScreenPoint | undefined;
  let hasDragged = false;

  const render = (): void => {
    if (!dialog.open) return;
    const { context, size } = fitCanvas(canvas);
    const { draw, style } = drawingNow();
    draw(context, view, size);
    drawNames(context, { view, size, destinations, style });
    drawArrow(context, { ...toScreen(view, size, standing), heading: standing.heading, style });
  };
  const sizeNow = (): Size => ({ width: canvas.clientWidth, height: canvas.clientHeight });
  const choiceAt = (pointer: ScreenPoint): Choice | undefined => {
    const marker = markerAt(destinations, pointer, (spot) => toScreen(view, sizeNow(), spot));
    if (marker !== undefined) return { destination: marker };
    const spot = toSpot(view, sizeNow(), pointer);
    const building = goldBuildingAt(gold, spot);
    if (building === undefined) return undefined;
    const destination = destinations.find(({ buildingId }) => buildingId === building.id);
    return destination === undefined ? { spot } : { destination };
  };
  const leave = (go: () => void): void => {
    dialog.close();
    go();
  };
  const listFound = (): void => {
    const found = findDestinations(destinations, search.value);
    list.replaceChildren(...(found.length === 0 ? [message(speaker.say("nothingFound"))] : found.map((destination) => createEntry(destination, speaker.language(), () => leave(() => goToDestination(destination))))));
    list.scrollTop = 0;
  };

  search.addEventListener("input", listFound);
  search.addEventListener("keydown", ({ key, isComposing }) => {
    const [first] = findDestinations(destinations, search.value);
    if (key === "Enter" && !isComposing && search.value.trim() !== "" && first !== undefined) leave(() => goToDestination(first));
  });
  find("#atlas-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", ({ target }) => {
    if (target === dialog) dialog.close();
  });
  canvas.addEventListener("pointerdown", ({ offsetX, offsetY, pointerId }) => {
    canvas.setPointerCapture(pointerId);
    pressed = { left: offsetX, top: offsetY };
    hasDragged = false;
  });
  canvas.addEventListener("pointermove", ({ offsetX, offsetY }) => {
    if (pressed === undefined) {
      canvas.style.cursor = choiceAt({ left: offsetX, top: offsetY }) === undefined ? "" : "pointer";
      return;
    }
    const [right, down] = [offsetX - pressed.left, offsetY - pressed.top];
    if (!hasDragged && Math.hypot(right, down) < CLICK_SLACK_PIXELS) return;
    hasDragged = true;
    pressed = { left: offsetX, top: offsetY };
    view = keepInside({ ...view, x: view.x - right / view.scale, z: view.z - down / view.scale }, area);
    render();
  });
  canvas.addEventListener("pointercancel", () => { pressed = undefined; });
  canvas.addEventListener("pointerup", ({ offsetX, offsetY }) => {
    if (pressed === undefined) return;
    pressed = undefined;
    if (hasDragged) return;
    const choice = choiceAt({ left: offsetX, top: offsetY });
    if (choice === undefined) return;
    leave(() => ("destination" in choice ? goToDestination(choice.destination) : goToSpot(choice.spot)));
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    const limits = { min: fitArea(area, sizeNow()).scale, max: DEEPEST_SCALE };
    view = keepInside(zoomAt(view, sizeNow(), { pointer: { left: event.offsetX, top: event.offsetY }, factor: Math.exp(-event.deltaY * WHEEL_SPEED), limits }), area);
    render();
  }, { passive: false });
  window.addEventListener("resize", render);
  speaker.onChange(listFound);

  return {
    isOpen: () => dialog.open,
    toggle: (now) => {
      if (dialog.open) return dialog.close();
      standing = now;
      view = { x: now.x, z: now.z, scale: OPENING_SCALE };
      search.value = "";
      dialog.showModal();
      listFound();
      render();
    },
  };
}

const keepInside = (view: MapView, { west, east, north, south }: Area): MapView => ({ ...view, x: Math.min(east, Math.max(west, view.x)), z: Math.min(south, Math.max(north, view.z)) });

function markerAt(destinations: readonly Destination[], pointer: ScreenPoint, onScreen: (spot: Spot) => ScreenPoint): Destination | undefined {
  return destinations
    .filter(({ isPlace }) => isPlace)
    .map((destination) => ({ destination, screen: onScreen(destination.middle) }))
    .map(({ destination, screen }) => ({ destination, pixels: Math.hypot(screen.left - pointer.left, screen.top - pointer.top) }))
    .filter(({ pixels }) => pixels < MARKER_REACH_PIXELS)
    .sort((a, b) => a.pixels - b.pixels)[0]?.destination;
}

function drawNames(context: CanvasRenderingContext2D, { view, size, destinations, style }: Readonly<{ view: MapView; size: Size; destinations: readonly Destination[]; style: MapStyle }>): void {
  context.font = style.nameFont;
  context.letterSpacing = style.nameSpacing;
  context.textBaseline = "middle";
  context.lineJoin = "round";
  const seen = destinations
    .filter(({ isPlace }) => isPlace || view.scale >= BUILDING_NAMES_SCALE)
    .map((destination) => ({ destination, at: toScreen(view, size, destination.middle) }))
    .filter(({ at }) => at.left > 0 && at.left < size.width && at.top > 0 && at.top < size.height);
  const labels = placeLabels(seen.map(({ destination, at }) => {
    const width = context.measureText(destination.name).width;
    const left = destination.isPlace ? at.left + LABEL_GAP : at.left - width / 2;
    return { name: destination.name, left, top: at.top - LABEL_HEIGHT / 2, width, height: LABEL_HEIGHT };
  }));
  context.strokeStyle = style.nameRim;
  context.lineWidth = 3.5;
  for (const { name, left, top } of labels) {
    context.strokeText(name, left, top + LABEL_HEIGHT / 2);
    context.fillStyle = style.name;
    context.fillText(name, left, top + LABEL_HEIGHT / 2);
  }
  for (const { destination, at } of seen) {
    if (destination.isPlace) drawMarker(context, at, style);
  }
}

function drawMarker(context: CanvasRenderingContext2D, { left, top }: ScreenPoint, { marker }: MapStyle): void {
  context.beginPath();
  if (marker.shape === "dot") context.arc(left, top, MARKER_RADIUS, 0, Math.PI * 2);
  else {
    for (const [x, y] of DIAMOND) context.lineTo(left + x * MARKER_RADIUS, top + y * MARKER_RADIUS);
    context.closePath();
  }
  context.fillStyle = marker.fill;
  context.strokeStyle = marker.rim;
  context.lineWidth = 1.5;
  context.fill();
  context.stroke();
}

function createEntry({ id, name, note }: Destination, language: Language, choose: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = name;
  if (language === "zh") button.title = note;
  button.dataset["place"] = id;
  button.addEventListener("click", choose);
  return button;
}

function message(text: string): HTMLParagraphElement {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}
