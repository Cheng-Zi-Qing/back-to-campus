import type { Group } from "three";
import type { Limb } from "../atmosphere/figureShade";
import type { Soaring } from "./soar";

export type Bird = Readonly<{ group: Group; take: (soaring: Soaring) => void; limbs: () => readonly Limb[] }>;
