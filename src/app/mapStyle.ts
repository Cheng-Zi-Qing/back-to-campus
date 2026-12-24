import type { Look } from "../look/look";

export type Tone = readonly [red: number, green: number, blue: number];
export type ReliefStyle = Readonly<{ low: Tone; high: Tone; contour: Tone; contourMeters: number; contourShare: number; shading: number }>;
export type TerrainStyle = Readonly<{ water: Tone; relief: ReliefStyle | null }>;
export type MapStyle = Readonly<{
  land: string; lot: string; street: string; kerb: string; path: string; rail: string; building: string; university: string; wall: string; universityWall: string;
  arrow: string; arrowRim: string; name: string; nameRim: string; nameFont: string; nameSpacing: string;
  marker: Readonly<{ shape: "dot" | "diamond"; fill: string; rim: string }>;
  terrain: TerrainStyle;
}>;

export const MAP_STYLES: Readonly<Record<Look, MapStyle>> = {
  real: {
    land: "#25231f", lot: "#322f29", street: "#857a62", kerb: "#171613", path: "#5a5344", rail: "#6d6758", building: "#4d483d", university: "#e3b341", wall: "#171613", universityWall: "#fbe3a0",
    arrow: "#ff6244", arrowRim: "#fff", name: "#fff6df", nameRim: "rgb(18 16 13 / 88%)", nameFont: '13px Georgia, "Songti SC", serif', nameSpacing: "0px",
    marker: { shape: "dot", fill: "#fff6df", rim: "#171613" },
    terrain: { water: [57, 78, 92], relief: null },
  },
  drawn: {
    land: "#cfe0a4", lot: "rgb(238 228 200 / 80%)", street: "#fffaf0", kerb: "rgb(140 122 82 / 45%)", path: "rgb(255 250 236 / 80%)", rail: "rgb(110 98 76 / 60%)", building: "#dcc8a6", university: "#f2a766", wall: "#b59d78", universityWall: "#b8673a",
    arrow: "#e0463a", arrowRim: "#fff", name: "#2f4a4c", nameRim: "rgb(255 251 238 / 92%)", nameFont: '600 12.5px Optima, "Gill Sans", "PingFang SC", sans-serif', nameSpacing: "0.5px",
    marker: { shape: "diamond", fill: "#1f8f9c", rim: "#fff" },
    terrain: { water: [126, 200, 218], relief: { low: [201, 222, 160], high: [234, 222, 172], contour: [140, 160, 96], contourMeters: 3, contourShare: 0.32, shading: 0.7 } },
  },
};
