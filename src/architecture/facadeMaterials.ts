import { DoubleSide, MeshStandardMaterial } from "three";
import type { Material } from "three";
import type { FacadeMaterial } from "./facade";
import { createWindowGlass } from "./windowGlass";
import { ROOM_SURFACE } from "./windowLights";

type StoneWork = "coursedLimestone" | "steelSheet" | "mirrorSteel" | "copperSheet" | "umberBrick" | "smoothStone" | "agedStone" | "sash" | "glass" | "blind" | "brick" | "brownBrick" | "shingleSteel" | "cypress" | "glassBlock" | "buffStone" | "boardConcrete" | "castStone" | "ironspotBrick" | "studdedBrick" | "terracottaPanel" | "perforatedSteel" | "sandPanel" | "slatePanel" | "charcoalTile" | "formedConcrete" | "limestonePanel" | "graniteSlab" | "tealPanel" | "bronzePanel" | "scoredBlock" | "rosePanel" | "redPanel" | "slateRoof" | "greenShingle" | "woodShingle" | "rubbleStone" | "patinaPanel" | "taupePanel" | "buffBrick" | "taupeBrick" | "redSandstone" | "zincPanel" | "paleChannelGlass" | "castPanel";

export function facadeMaterials({ coursedLimestone, steelSheet, mirrorSteel, copperSheet, umberBrick, smoothStone, sash, glass, blind, agedStone, brick, brownBrick, shingleSteel, cypress, glassBlock, buffStone, boardConcrete, castStone, ironspotBrick, studdedBrick, terracottaPanel, perforatedSteel, sandPanel, slatePanel, charcoalTile, formedConcrete, limestonePanel, graniteSlab, tealPanel, bronzePanel, scoredBlock, rosePanel, redPanel, slateRoof, greenShingle, woodShingle, rubbleStone, patinaPanel, taupePanel, buffBrick, taupeBrick, redSandstone, zincPanel, paleChannelGlass, castPanel }: Readonly<Record<StoneWork, Material>>): Readonly<Record<FacadeMaterial, Material>> {
  return {
    coursedLimestone, steelSheet, mirrorSteel, copperSheet, umberBrick, smoothStone, sash, glass, blind, agedStone, brick, brownBrick, shingleSteel, cypress, glassBlock, buffStone, boardConcrete, castStone, ironspotBrick, studdedBrick, terracottaPanel, perforatedSteel, sandPanel, slatePanel, charcoalTile, formedConcrete, limestonePanel, graniteSlab, tealPanel, bronzePanel, scoredBlock, rosePanel, redPanel, slateRoof, greenShingle, woodShingle, rubbleStone, patinaPanel, taupePanel, buffBrick, taupeBrick, redSandstone, zincPanel, paleChannelGlass, castPanel,
    veiledWindow: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0x71829c, roughness: 0.6, emissive: 0xffd48c, emissiveIntensity: 0.6 }),
    crimsonGlow: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0xa3101c, roughness: 0.85, emissive: 0xc01020, emissiveIntensity: 0.3 }),
    frostedGlass: new MeshStandardMaterial({ color: 0xb4cbc8, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0.26 }),
    downlight: new MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc98a, emissiveIntensity: 4 }),
    precast: new MeshStandardMaterial({ color: 0xc4b8a2, roughness: 0.9, side: DoubleSide }),
    panel: new MeshStandardMaterial({ color: 0xd9d3c3, roughness: 0.85, side: DoubleSide }),
    fluted: new MeshStandardMaterial({ color: 0xc3bdac, roughness: 0.9, side: DoubleSide }),
    wood: new MeshStandardMaterial({ color: 0xb08a5c, roughness: 0.6 }),
    fin: new MeshStandardMaterial({ color: 0x5d666a, roughness: 0.55, metalness: 0.35 }),
    spandrel: new MeshStandardMaterial({ color: 0x5d837f, roughness: 0.2, metalness: 0.1 }),
    clearGlass: new MeshStandardMaterial({ color: 0x5f8f8c, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false }),
    interior: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0xe9e4d8, roughness: 0.9, emissive: 0xffe2b4, emissiveIntensity: 0.32 }),
    litInterior: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0xe9dcc4, roughness: 0.9, emissive: 0xffc07a, emissiveIntensity: 0.7 }),
    darkTimber: new MeshStandardMaterial({ color: 0x35241f, roughness: 0.8 }),
    stucco: new MeshStandardMaterial({ color: 0xcdbb95, roughness: 0.95 }),
    darkRoof: new MeshStandardMaterial({ color: 0x4b5052, roughness: 0.85, side: DoubleSide }),
    goldPanel: new MeshStandardMaterial({ color: 0xf0ab00, roughness: 0.5, metalness: 0.1, side: DoubleSide }),
    buffTrim: new MeshStandardMaterial({ color: 0xad9672, roughness: 0.92, side: DoubleSide }),
    darkGreen: new MeshStandardMaterial({ color: 0x24443a, roughness: 0.55, metalness: 0.2 }),
    terracotta: new MeshStandardMaterial({ color: 0xa87a68, roughness: 0.9 }),
    copper: new MeshStandardMaterial({ color: 0x5f8576, roughness: 0.7, metalness: 0.15, side: DoubleSide }),
    rustSteel: new MeshStandardMaterial({ color: 0x46302a, roughness: 0.75, metalness: 0.15 }),
    channelGlass: new MeshStandardMaterial({ color: 0xb7d3b4, roughness: 0.35, emissive: 0x9fc98c, emissiveIntensity: 0.3 }),
    sandPrecast: new MeshStandardMaterial({ color: 0xb5a78e, roughness: 0.92, side: DoubleSide }),
    greyCurtain: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0x5b605f, roughness: 0.7 }),
    seaFrostedGlass: new MeshStandardMaterial({ color: 0x8b9a94, roughness: 0.35, emissive: 0xffd9a0, emissiveIntensity: 0.05 }),
    maroonSteel: new MeshStandardMaterial({ color: 0x56262c, roughness: 0.6, metalness: 0.1, side: DoubleSide }),
    tanPrecast: new MeshStandardMaterial({ color: 0x9f907b, roughness: 0.92, side: DoubleSide }),
    sageSteel: new MeshStandardMaterial({ color: 0x8b8f78, roughness: 0.6, metalness: 0.1, side: DoubleSide }),
    sageSheet: new MeshStandardMaterial({ color: 0x8e9679, roughness: 0.6, metalness: 0.1, side: DoubleSide }),
    signalYellow: new MeshStandardMaterial({ color: 0xd9a81e, roughness: 0.6 }),
    paleDoor: new MeshStandardMaterial({ color: 0xcfd3d4, roughness: 0.6, metalness: 0.1 }),
    redDoor: new MeshStandardMaterial({ color: 0x7d2a33, roughness: 0.5, metalness: 0.1 }),
    verdigrisSteel: new MeshStandardMaterial({ color: 0x7d988c, roughness: 0.55, metalness: 0.15, side: DoubleSide }),
    spruceSheet: new MeshStandardMaterial({ color: 0x55695a, roughness: 0.6, metalness: 0.1, side: DoubleSide }),
    skyBlueGlass: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0x3a6f9c, roughness: 0.1, metalness: 0.3, emissive: 0x3f86c4, emissiveIntensity: 0.07 }),
    amberGlass: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0x8a5a20, roughness: 0.1, metalness: 0.3, emissive: 0xd08a2c, emissiveIntensity: 0.07 }),
    wineGlass: new MeshStandardMaterial({ name: ROOM_SURFACE, color: 0x4a1526, roughness: 0.12, metalness: 0.1, emissive: 0x7a2038, emissiveIntensity: 0.12 }),
    paleMetal: new MeshStandardMaterial({ color: 0xd4d7d8, roughness: 0.6, metalness: 0.1, side: DoubleSide }),
    steel: new MeshStandardMaterial({ color: 0xaeb5b4, roughness: 0.45, metalness: 0.4 }),
    groundFacingGlass: createWindowGlass({ color: 0x1d2a2c, ior: 1.3 }),
    curtainGlass: createWindowGlass({ color: 0x24424a }),
    door: new MeshStandardMaterial({ color: 0x3b4245, roughness: 0.5, metalness: 0.3 }),
    roof: new MeshStandardMaterial({ color: 0xa9a9a4, roughness: 0.95 }),
    bronze: new MeshStandardMaterial({ color: 0x2f2d2b, roughness: 0.55, metalness: 0.35, side: DoubleSide }),
    metalPanel: new MeshStandardMaterial({ color: 0x51463f, roughness: 0.6, metalness: 0.2, side: DoubleSide }),
    cabinet: new MeshStandardMaterial({ color: 0x5f7a68, roughness: 0.7 }),
    awning: new MeshStandardMaterial({ color: 0x9c2438, roughness: 0.85, side: DoubleSide }),
    lightMetal: new MeshStandardMaterial({ color: 0x9aa3a6, roughness: 0.55, metalness: 0.15, side: DoubleSide }),
    redBrick: brick,
    concrete: new MeshStandardMaterial({ color: 0x9c978c, roughness: 0.95, side: DoubleSide }),
  };
}
