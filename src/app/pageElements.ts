import { requirePresent } from "../invariant";

export const elementOn = <Kind extends HTMLElement = HTMLElement>(selector: string): Kind => requirePresent(document.querySelector<Kind>(selector), `${selector} element`);

export function onPress(button: HTMLElement, act: () => void): void {
  button.addEventListener("click", () => {
    button.blur();
    act();
  });
}
