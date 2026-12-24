import { sunDirection } from "./sunDirection";

export const SUN_ANGLES = { azimuthDegrees: 257, elevationDegrees: 4.2 } as const;
export const SUN = sunDirection(SUN_ANGLES);

const glslVec3 = (x: number, y: number, z: number): string =>
  `vec3(${x.toFixed(6)}, ${y.toFixed(6)}, ${z.toFixed(6)})`;

export const SUNSET_GRADIENT_GLSL = /* glsl */ `
  const vec3 SUN_DIRECTION = ${glslVec3(SUN.x, SUN.y, SUN.z)};

  float towardSun(vec3 direction) {
    vec2 flatDirection = direction.xz / max(length(direction.xz), 0.0001);
    return dot(flatDirection, normalize(SUN_DIRECTION.xz)) * 0.5 + 0.5;
  }

  vec3 sunsetGradient(vec3 direction) {
    float height = clamp(direction.y, 0.0, 1.0);
    vec3 zenith = vec3(0.035, 0.065, 0.200);

    vec3 warm = mix(vec3(1.750, 0.620, 0.130), vec3(1.250, 0.310, 0.110), smoothstep(0.00, 0.10, height));
    warm = mix(warm, vec3(0.720, 0.190, 0.230), smoothstep(0.07, 0.24, height));
    warm = mix(warm, vec3(0.240, 0.130, 0.340), smoothstep(0.20, 0.46, height));
    warm = mix(warm, zenith, smoothstep(0.40, 0.90, height));

    vec3 cool = mix(vec3(0.200, 0.150, 0.300), vec3(0.420, 0.200, 0.340), smoothstep(0.00, 0.14, height));
    cool = mix(cool, vec3(0.130, 0.120, 0.310), smoothstep(0.12, 0.40, height));
    cool = mix(cool, zenith, smoothstep(0.35, 0.85, height));

    vec3 color = mix(cool, warm, smoothstep(0.25, 0.97, towardSun(direction)));
    float sunCosine = max(dot(direction, SUN_DIRECTION), 0.0);
    color += vec3(1.00, 0.36, 0.08) * pow(sunCosine, 10.0) * 0.28;
    color += vec3(1.00, 0.52, 0.16) * pow(sunCosine, 90.0) * 0.90;
    return color;
  }
`;
