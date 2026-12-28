import type { Object3D } from "three";
import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { drawnParts, drawnSolids } from "../physics/drawnSolids";
import type { Drawn } from "../physics/drawnSolids";
import { onListedDeck, onMappedWalk } from "../physics/solids";
import type { Travel } from "../walk/travel";
import type { CampusPlan } from "./campusPlan";
import { partOf } from "./parts";

export type WhatStands = Readonly<{ see: () => void; learnFor: (milliseconds: number) => void }>;

export function createWhatStands(grown: Object3D, { plan, crafted, travel }: Readonly<{ plan: CampusPlan; crafted: Pick<SchoolLandmarks, "decks">; travel: Travel }>): WhatStands {
  const known = new Set<Object3D>();
  const waiting: Drawn[] = [];
  const around = { groundAt: plan.terrain.heightAt, isOnWalk: onMappedWalk(plan.generated), isListed: onListedDeck(crafted.decks) };
  return {
    see: () => {
      for (const thing of grown.children.filter((child) => !known.has(child))) {
        known.add(thing);
        if (partOf(thing) === "crafted buildings") waiting.push(...drawnParts(thing));
      }
    },
    learnFor: (milliseconds) => {
      const end = performance.now() + milliseconds;
      while (waiting.length > 0 && performance.now() < end) {
        const next = waiting.shift();
        if (next !== undefined) travel.learn(drawnSolids(next, around));
      }
    },
  };
}
