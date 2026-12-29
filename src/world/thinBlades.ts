const SKY_THROUGH_BLADES = 1;

export const skyThroughBlades = (lawnShare: string): string => /* glsl */ `
  #include <lights_fragment_end>
  #ifndef DRAWN
    reflectedLight.indirectDiffuse *= 1.0 + ${SKY_THROUGH_BLADES.toFixed(2)} * ${lawnShare};
  #endif
`;
