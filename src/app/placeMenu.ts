import type { Place } from "../world/mapPackage";

export function createPlaceMenu(container: HTMLElement, places: readonly Place[], visit: (place: Place) => void): void {
  const buttons = places.map((place) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = place.name;
    button.title = place.note;
    button.dataset["place"] = place.id;
    button.addEventListener("click", () => {
      for (const other of buttons) other.ariaPressed = String(other === button);
      button.blur();
      visit(place);
    });
    return button;
  });
  container.replaceChildren(...buttons);
}
