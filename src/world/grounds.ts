import { isInsideRing } from "./rings";
import type { Ring } from "./rings";

export type NamedGround = Readonly<{ name: string; ring: Ring }>;

export const groundAt = (grounds: readonly NamedGround[], { x, z }: Readonly<{ x: number; z: number }>): NamedGround | undefined => grounds.find(({ ring }) => isInsideRing(ring, x, z));
