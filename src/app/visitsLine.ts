import type { Speaker } from "./language";
import { elementOn } from "./pageElements";
import { countVisit } from "./visits";

export async function tellVisits(schoolId: string, speaker: Speaker): Promise<void> {
  const visits = await countVisit({ schoolId, isAutomated: navigator.webdriver }, { memory: window.localStorage, ask: window.fetch.bind(window) });
  if (visits === undefined) return;
  const line = elementOn("#visits");
  const tell = (): void => { line.textContent = `${visits.toLocaleString("en-US")} ${speaker.say("visits")}`; };
  tell();
  speaker.onChange(tell);
}
