export const DEPTH = { near: 0.2, bits: 24 } as const;

type Stacked = Readonly<{ gap: number; distance: number; pushedBack: number }>;

export const leadInDepthSteps = ({ gap, distance, pushedBack }: Stacked): number => (gap * DEPTH.near * 2 ** DEPTH.bits) / distance ** 2 + pushedBack;
