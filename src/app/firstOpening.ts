import { asksFor, poseFrom } from "./address";
import { closeEyes, shouldOpen } from "./opening";
import type { Opening } from "./opening";
import { elementOn } from "./pageElements";

export function openingFor(schoolId: string): Opening | undefined {
  const seenKey = `back-to-campus.opening.${schoolId}`;
  const { search, hash } = window.location;
  const isWanted = shouldOpen({ search, hasPose: poseFrom(hash) !== undefined, wasSeen: window.localStorage.getItem(seenKey) !== null, wantsStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
  return isWanted ? closeEyes({ element: elementOn("#eyelids"), onEnd: () => window.localStorage.setItem(seenKey, "yes") }) : undefined;
}

export const seesCrowd = (opening: Opening | undefined): boolean => opening !== undefined || asksFor(window.location.search, "film");
