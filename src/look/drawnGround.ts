import { HAS_FALLEN_LEAVES, SEASON } from "../assets/materials/season";

export const DRAWN_LAWN_GLSL = /* glsl */ `
  #ifdef DRAWN
    float wash = spotNoise(vSpot / 6.0) * 0.55 + spotNoise(vSpot / 1.7 + 9.0) * 0.3 + spotNoise(vSpot * 1.9) * 0.15;
    vec3 meadow = mix(vec3(0.17, 0.34, 0.1), vec3(0.3, 0.46, 0.12), smoothstep(0.4, 0.62, wash));
    float strokes = spotNoise(vec2(vSpot.x * 16.0, vSpot.y * 4.0)) * spotNoise(vSpot * 5.0 + 4.0);
    lawn = mix(meadow, vec3(0.42, 0.56, 0.18), smoothstep(0.42, 0.5, strokes) * 0.55 * isNearby);
    lawn = mix(lawn, meadow * 0.72, smoothstep(0.1, 0.04, strokes) * 0.35 * isNearby);
  #endif
`;

export const DRAWN_PAVING_GLSL = /* glsl */ `
  #ifdef DRAWN
    float slabWash = 0.93 + 0.12 * spotHash(slabOf(vSpot)) + 0.08 * (spotNoise(vSpot / 1.4) - 0.5);
    concrete = vec3(0.58, 0.55, 0.47) * slabWash * mix(0.72, 1.0, mix(1.0, smoothstep(0.008, 0.03, slabEdge(vSpot)), isNearby));
    float roadWash = 0.93 + 0.14 * spotNoise(vSpot / 2.6) + 0.05 * spotNoise(vSpot * 1.7);
    vec3 drawnPour = vec3(0.43, 0.42, 0.39);
    vec3 drawnBrick = vec3(0.4, 0.24, 0.19) * mix(0.85, 1.12, mix(0.5, spotHash(floor(brickSpot(vSpot))), isNearby));
    yardPour = drawnPour * vec3(1.02, 0.98, 0.92) * roadWash;
    yardTar = vec3(0.215, 0.225, 0.245) * roadWash;
    asphalt = mix(mix(vec3(0.19, 0.2, 0.225), drawnPour, isConcreteRoad), drawnBrick, isBrickRoad) * roadWash;
    patterned = pattern.rgb * roadWash;
    asphalt = mix(asphalt, patterned, pattern.a);
  #endif
`;

const DRIFTED_LEAVES_GLSL = /* glsl */ `
  #ifdef DRAWN
    vec2 leafCell = floor(vSpot / 0.24);
    vec2 leafDice = vec2(spotHash(leafCell + 13.0), spotHash(leafCell + 47.0));
    vec2 fromLeaf = fract(vSpot / 0.24) - 0.3 - 0.4 * leafDice;
    float leafTurn = leafDice.x * 6.2831853;
    fromLeaf = mat2(cos(leafTurn), -sin(leafTurn), sin(leafTurn), cos(leafTurn)) * fromLeaf;
    float leafShape = 1.0 - smoothstep(0.7, 0.85, length(fromLeaf / vec2(0.25, 0.17)));
    float drifted = smoothstep(0.5, 0.78, spotNoise(vSpot / 3.7) * 0.6 + spotNoise(vSpot / 1.1) * 0.4);
    float isLeaf = leafShape * step(leafDice.y, drifted * 0.35) * (1.0 - smoothstep(10.0, 34.0, distanceAway)) * (1.0 - max(shores.x, shores.y));
    vec3 leafTone = mix(vec3(0.72, 0.42, 0.06), vec3(0.62, 0.16, 0.04), step(0.6, leafDice.x));
    near = mix(near, leafTone, isLeaf * 0.9);
  #endif
`;

export const FALLEN_LEAVES_GLSL = HAS_FALLEN_LEAVES[SEASON] ? DRIFTED_LEAVES_GLSL : "";
