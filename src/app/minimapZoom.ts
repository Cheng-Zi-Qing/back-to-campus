import { canZoom, USUAL_REACH, zoomedReach } from "./minimapReach";
import { elementOn, onPress } from "./pageElements";

const STEPS_PER_WHEEL_PIXEL = 0.004;

export function createMinimapZoom(minimap: HTMLElement): () => number {
  const [nearer, wider] = [elementOn<HTMLButtonElement>("#zoom-in"), elementOn<HTMLButtonElement>("#zoom-out")];
  let reach = USUAL_REACH;
  const zoom = (steps: number): void => {
    reach = zoomedReach(reach, steps);
    const { isInLeft, isOutLeft } = canZoom(reach);
    nearer.disabled = !isInLeft;
    wider.disabled = !isOutLeft;
  };
  onPress(nearer, () => zoom(1));
  onPress(wider, () => zoom(-1));
  for (const element of [minimap, elementOn("#minimap-zoom")]) {
    element.addEventListener("wheel", (event) => {
      event.preventDefault();
      zoom(-event.deltaY * STEPS_PER_WHEEL_PIXEL);
    }, { passive: false });
  }
  return () => reach;
}
