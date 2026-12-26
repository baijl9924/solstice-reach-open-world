// GLSL ES 3.00 shader suite: atmospheric sky dome with painted clouds, PCF soft shadows,
// multi-biome splatted terrain with roads, stylized sparkling water, instanced foliage, and glowing FX.

const COMMON_LIGHTING_GLSL = /* glsl */ `
float sampleShadowPCF(sampler2D shadowMap, vec4 shadowPos, float ndl) {
  vec3 proj = shadowPos.xyz / shadowPos.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) {
    return 1.0;
  }
  float bias = max(0.0038 * (1.0 - ndl), 0.0012);
  vec2 texel = 1.0 / vec2(textureSize(shadowMap, 0));
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(shadowMap, proj.xy + vec2(x, y) * texel * 1.4).r;
      lit += (proj.z - bias <= d) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

vec3 toLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 applyAerialFog(vec3 colorLin, vec3 worldPos, vec3 camPos, vec3 fogColorSrgb, vec3 sunDir, vec3 sunColorSrgb) {
  vec3 viewVec = worldPos - camPos;
  float dist = length(viewVec);
  vec3 viewDir = viewVec / max(dist, 0.0001);
  float heightFalloff = exp(-max(worldPos.y, 0.0) * 0.0105);
  float nearFog = 1.0 - exp(-max(dist - 46.0, 0.0) * 0.00068 * (0.65 + 0.55 * heightFalloff));
  // Smooth far-horizon fade so distant ocean & skyline melt seamlessly into the glowing sky dome
  float horizonFade = smoothstep(380.0, 820.0, dist);
  float fogAmt = clamp(max(nearFog * 0.64, horizonFade * 0.94), 0.0, 0.96);
  float sunScatter = pow(max(dot(viewDir, normalize(sunDir)), 0.0), 6.0);
  vec3 fogLin = toLinear(fogColorSrgb);
  vec3 sunLin = toLinear(sunColorSrgb);
  vec3 finalFog = mix(fogLin, sunLin * 1.18, sunScatter * 0.36);
  return mix(colorLin, finalFog, fogAmt);
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
`;

export const SKY_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p;
  gl_Position = vec4(p, 0.9999, 1.0);
}
`;

export const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform float uTime;
uniform float uAurora;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float cloudFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = p * 2.04 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec4 farPt = uInvViewProj * vec4(vUv, 1.0, 1.0);
  vec3 dir = normalize(farPt.xyz / farPt.w - uCamPos);
  vec3 sun = normalize(uSunDir);
  vec3 zenLin = pow(max(uSkyZenith, vec3(0.0)), vec3(2.2));
  vec3 horLin = pow(max(uSkyHorizon, vec3(0.0)), vec3(2.2));
  vec3 sunLin = pow(max(uSunColor, vec3(0.0)), vec3(2.2));

  float up = clamp(dir.y, 0.0, 1.0);
  float horizonGlow = pow(1.0 - up, 3.8);
  vec3 sky = mix(zenLin, horLin, pow(1.0 - up, 1.85));

  // Solar scattering halo & crisp sun disc
  float sunCos = max(dot(dir, sun), 0.0);
  sky += sunLin * (pow(sunCos, 8.0) * 0.42 + pow(sunCos, 64.0) * 0.85);
  float sunDisc = smoothstep(0.9984, 0.9994, sunCos);
  sky = mix(sky, sunLin * 2.6 + vec3(0.5), sunDisc);

  // Soft warm horizon bloom
  sky += sunLin * horizonGlow * 0.16;

  // Shimmering Solstice Awakening Aurora Borealis curtains dancing across the upper twilight sky!
  if (uAurora > 0.02 && dir.y > 0.04) {
    vec2 aUv = dir.xz / (dir.y + 0.22);
    float waveA = sin(aUv.x * 2.4 + uTime * 0.25 + noise2(aUv * 1.3) * 3.6);
    float waveB = sin(aUv.x * 3.8 - aUv.y * 1.4 - uTime * 0.18 + noise2(aUv * 2.1) * 2.8);
    float curtain = smoothstep(0.12, 0.84, (waveA * 0.5 + 0.5) * (waveB * 0.5 + 0.5));
    float heightBand = smoothstep(0.04, 0.22, dir.y) * (1.0 - smoothstep(0.42, 0.86, dir.y));
    float shimmer = 0.72 + 0.28 * sin(aUv.x * 12.0 + uTime * 1.2);
    vec3 aurTeal = vec3(0.08, 0.96, 0.78);
    vec3 aurViolet = vec3(0.46, 0.34, 0.98);
    vec3 aurGold = vec3(1.0, 0.82, 0.36);
    vec3 aurCol = mix(aurTeal, mix(aurGold, aurViolet, 0.45), smoothstep(0.12, 0.38, dir.y));
    sky += aurCol * curtain * heightBand * shimmer * uAurora * 1.25;
  }

  // Painted volumetric-style cumulus clouds on upper dome
  if (dir.y > 0.025) {
    vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.12 + vec2(uTime * 0.0085, -uTime * 0.004);
    float n1 = cloudFbm(cloudUv);
    float n2 = cloudFbm(cloudUv * 1.95 + vec2(n1 * 0.65, -uTime * 0.006));
    float density = smoothstep(0.47, 0.74, n1 * 0.65 + n2 * 0.45);
    density *= smoothstep(0.025, 0.18, dir.y) * (1.0 - smoothstep(0.65, 0.95, dir.y) * 0.42);
    float sunLit = smoothstep(0.32, 0.74, n2 + sunCos * 0.34);
    vec3 cloudDark = mix(zenLin * 0.72, horLin * 0.78, 0.55);
    vec3 cloudBright = mix(vec3(0.98, 0.95, 0.88), sunLin * 1.45, 0.42);
    vec3 cloudCol = mix(cloudDark, cloudBright, sunLit);
    sky = mix(sky, cloudCol, density * 0.84);
  } else {
    sky = mix(horLin, horLin * 0.62, clamp(-dir.y * 4.0, 0.0, 1.0));
  }

  vec3 mapped = pow(acesToneMap(sky * 1.15), vec3(1.0 / 2.2));
  fragColor = vec4(mapped, 1.0);
}
`;

export const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}
`;

export const SHADOW_INST_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 4) in vec4 aInstPosScale;
layout(location = 5) in vec4 aInstYawTint;
uniform mat4 uLightVP;
void main() {
  float c = cos(aInstYawTint.x), s = sin(aInstYawTint.x);
  vec3 p = aPos * aInstPosScale.w;
  vec3 wp = aInstPosScale.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  gl_Position = uLightVP * vec4(wp, 1.0);
}
`;

export const SHADOW_FRAG = `#version 300 es
precision highp float;
void main() {}
`;

export const TERRAIN_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec4 aMeta; // road, canyon, alpine, ao

uniform mat4 uViewProj;
uniform mat4 uLightVP;

out vec3 vWorldPos;
out vec3 vNorm;
out vec4 vMeta;
out vec4 vShadowPos;

void main() {
  vWorldPos = aPos;
  vNorm = aNorm;
  vMeta = aMeta;
  // Normal-offset shadow projection eliminates diagonal self-shadow striping on rolling hills
  vShadowPos = uLightVP * vec4(aPos + aNorm * 0.55, 1.0);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

export const TERRAIN_FRAG = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNorm;
in vec4 vMeta;
in vec4 vShadowPos;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform sampler2D uShadowMap;

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

${COMMON_LIGHTING_GLSL}

void main() {
  vec3 N = normalize(vNorm);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  float y = vWorldPos.y;
  float slope = 1.0 - clamp(N.y, 0.0, 1.0);
  float roadMask = vMeta.x;
  float canyonW = vMeta.y;
  float alpineW = vMeta.z;
  float ao = vMeta.w;

  // Painterly multi-scale procedural surface detail
  float dMacro = vnoise(vWorldPos.xz * 0.045);
  float dFine = vnoise(vWorldPos.xz * 0.24);
  float dMicro = vnoise(vWorldPos.xz * 0.95);
  float strata = sin(y * 1.45 + dMacro * 3.0) * 0.5 + 0.5;

  // Biome base albedo palette
  vec3 sandDry = mix(vec3(0.86, 0.78, 0.56), vec3(0.79, 0.69, 0.48), dFine);
  vec3 sandWet = vec3(0.46, 0.42, 0.34);
  vec3 grassSun = mix(vec3(0.22, 0.54, 0.21), vec3(0.38, 0.63, 0.23), dMacro * 0.68 + dFine * 0.32);
  vec3 grassPine = mix(vec3(0.15, 0.38, 0.20), vec3(0.24, 0.47, 0.24), dFine);
  vec3 canyonFloor = mix(vec3(0.80, 0.47, 0.28), vec3(0.68, 0.36, 0.22), dFine);
  vec3 rockCoastal = mix(vec3(0.36, 0.35, 0.31), vec3(0.55, 0.50, 0.42), strata * 0.72 + dFine * 0.28);
  rockCoastal = mix(rockCoastal, vec3(0.26, 0.42, 0.22), smoothstep(0.55, 0.85, N.y) * 0.42);
  vec3 rockCanyon = mix(vec3(0.72, 0.37, 0.24), vec3(0.86, 0.56, 0.36), strata);
  vec3 snowCol = mix(vec3(0.88, 0.92, 0.97), vec3(0.97, 0.98, 1.0), dFine);

  // Height & biome turf composition
  vec3 turf = mix(grassSun, grassPine, smoothstep(22.0, 44.0, y) * 0.65 + alpineW * 0.55);
  turf = mix(turf, canyonFloor, canyonW);

  // Shoreline beach sand & submerged seabed tint
  float beachW = 1.0 - smoothstep(1.2, 4.4, y);
  vec3 sand = mix(sandWet, sandDry, smoothstep(-0.6, 1.6, y));
  vec3 col = mix(turf, sand, beachW);

  // Alpine snow-caps on northern summit above y = 47
  float snowW = smoothstep(46.0, 56.0, y + (dMacro - 0.5) * 4.5) * smoothstep(0.42, 0.14, slope) * alpineW;
  col = mix(col, snowCol, snowW);

  // Steep cliff strata rock
  float cliffW = smoothstep(0.22, 0.44, slope);
  vec3 rock = mix(rockCoastal, rockCanyon, canyonW);
  col = mix(col, rock, cliffW);

  // Sun-baked ochre cobblestone / gravel road with subtle borders & pebble micro-grain
  if (roadMask > 0.01) {
    vec3 roadBase = mix(vec3(0.80, 0.69, 0.50), vec3(0.71, 0.58, 0.41), dMicro * 0.6 + dFine * 0.4);
    float edgeHighlight = smoothstep(0.05, 0.35, roadMask) * (1.0 - smoothstep(0.45, 0.85, roadMask));
    roadBase = mix(roadBase, vec3(0.62, 0.56, 0.44), edgeHighlight * 0.4);
    col = mix(col, roadBase, roadMask * 0.94);
  }

  // Stylized warm-sun / cool-shadow hemisphere illumination + 3x3 PCF soft shadows (linear PBR-lite space!)
  vec3 albedoLin = toLinear(col);
  vec3 sunLin = toLinear(uSunColor);
  vec3 ambSkyLin = toLinear(uAmbientSky);
  vec3 ambGndLin = toLinear(uAmbientGround);

  float ndl = max(dot(N, L), 0.0);
  float shadow = ndl > 0.01 ? sampleShadowPCF(uShadowMap, vShadowPos, ndl) : 0.0;
  float wrapSun = smoothstep(-0.06, 0.82, dot(N, L));
  vec3 hemi = mix(ambGndLin, ambSkyLin, N.y * 0.5 + 0.5) * ao;
  vec3 lit = albedoLin * (hemi * 0.78 + sunLin * (ndl * 1.48 * shadow + wrapSun * 0.16 * (0.3 + 0.7 * shadow)));

  // Soft warm sunlit rim on grassy crests
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.4) * (1.0 - cliffW) * max(L.y, 0.15);
  lit += sunLin * rim * 0.07 * shadow;

  lit = applyAerialFog(lit, vWorldPos, uCamPos, uFogColor, uSunDir, uSunColor);
  lit = pow(acesToneMap(lit * 1.12), vec3(1.0 / 2.2));
  fragColor = vec4(lit, 1.0);
}
`;

export const MESH_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aEmissive;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightVP;

out vec3 vWorldPos;
out vec3 vNorm;
out vec3 vColor;
out float vEmissive;
out vec4 vShadowPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vColor = aColor;
  vEmissive = aEmissive;
  vShadowPos = uLightVP * vec4(wp.xyz + vNorm * 0.45, 1.0);
  gl_Position = uViewProj * wp;
}
`;

export const MESH_FRAG = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNorm;
in vec3 vColor;
in float vEmissive;
in vec4 vShadowPos;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uFogColor;
uniform float uLanternGlow;
uniform float uAlpha;
uniform sampler2D uShadowMap;

${COMMON_LIGHTING_GLSL}

void main() {
  vec3 N = normalize(vNorm);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 H = normalize(L + V);

  vec3 colLin = toLinear(vColor);
  vec3 sunLin = toLinear(uSunColor);
  vec3 ambSkyLin = toLinear(uAmbientSky);
  vec3 ambGndLin = toLinear(uAmbientGround);

  float ndl = max(dot(N, L), 0.0);
  float shadow = ndl > 0.01 ? sampleShadowPCF(uShadowMap, vShadowPos, ndl) : 0.0;
  vec3 hemi = mix(ambGndLin, ambSkyLin, N.y * 0.5 + 0.5);
  float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.28 * shadow;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.6) * 0.08;

  vec3 lit = colLin * (hemi * 0.82 + sunLin * (ndl * 1.48 * shadow + 0.12)) + sunLin * (spec + rim);
  if (vEmissive > 0.01) {
    lit += colLin * vEmissive * (0.95 + uLanternGlow * 1.45);
  }

  lit = applyAerialFog(lit, vWorldPos, uCamPos, uFogColor, uSunDir, uSunColor);
  lit = pow(acesToneMap(lit * 1.12), vec3(1.0 / 2.2));
  fragColor = vec4(lit, uAlpha);
}
`;

export const INST_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aEmissive;
layout(location = 4) in vec4 aInstPosScale;
layout(location = 5) in vec4 aInstYawTint;

uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform float uTime;
uniform float uSway;

out vec3 vWorldPos;
out vec3 vNorm;
out vec3 vColor;
out float vEmissive;
out vec4 vShadowPos;

void main() {
  float c = cos(aInstYawTint.x), s = sin(aInstYawTint.x);
  vec3 p = aPos * aInstPosScale.w;
  // Gentle sea-breeze sway proportional to canopy height
  if (uSway > 0.001 && aPos.y > 0.5) {
    float phase = uTime * 1.65 + aInstPosScale.x * 0.09 + aInstPosScale.z * 0.07;
    float bend = sin(phase) * uSway * max(aPos.y - 0.5, 0.0) * 0.08 * aInstPosScale.w;
    p.x += bend;
    p.z += bend * 0.45;
  }
  vec3 wp = aInstPosScale.xyz + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  vWorldPos = wp;
  vNorm = normalize(vec3(aNorm.x * c + aNorm.z * s, aNorm.y, -aNorm.x * s + aNorm.z * c));
  vColor = aColor * aInstYawTint.yzw;
  vEmissive = aEmissive;
  vShadowPos = uLightVP * vec4(wp + vNorm * 0.45, 1.0);
  gl_Position = uViewProj * vec4(wp, 1.0);
}
`;

export const WATER_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPosDepth; // x, y, z, waterDepth

uniform mat4 uViewProj;
uniform float uTime;

out vec3 vWorldPos;
out float vDepth;

void main() {
  vec3 p = aPosDepth.xyz;
  float wave = sin(p.x * 0.09 + uTime * 1.6) * 0.11 + cos(p.z * 0.08 - uTime * 1.25) * 0.09;
  float damp = clamp(aPosDepth.w * 0.45, 0.0, 1.0);
  p.y += wave * damp;
  vWorldPos = p;
  vDepth = aPosDepth.w;
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;

export const WATER_FRAG = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in float vDepth;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uTime;

float wHash(vec2 p) {
  return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
}

float wNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
    mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

${COMMON_LIGHTING_GLSL}

void main() {
  if (vDepth < -0.55) discard;
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Three scrolling wave octaves for crisp animated ripples & sparkling micro-glints
  vec2 p1 = vWorldPos.xz * 0.14 + vec2(uTime * 0.32, uTime * 0.21);
  vec2 p2 = vWorldPos.xz * 0.34 - vec2(uTime * 0.24, -uTime * 0.35);
  vec2 p3 = vWorldPos.xz * 0.72 + vec2(-uTime * 0.42, uTime * 0.28);
  float n1 = wNoise(p1) - 0.5;
  float n2 = wNoise(p2) - 0.5;
  float n3 = wNoise(p3) - 0.5;
  vec3 N = normalize(vec3((n1 + n2 * 0.7 + n3 * 0.35) * 0.26, 1.0, (n2 - n3 * 0.75 + n1 * 0.3) * 0.26));

  // Depth-based crystal turquoise shallow -> rich sapphire deep ocean (linear space)
  float depthT = clamp(vDepth / 10.5, 0.0, 1.0);
  vec3 shallowCol = toLinear(vec3(0.07, 0.68, 0.70));
  vec3 deepCol = toLinear(vec3(0.03, 0.18, 0.42));
  vec3 waterBody = mix(shallowCol, deepCol, pow(depthT, 0.62));

  // Rich Fresnel sky & sunset reflection gradient
  float ndv = max(dot(N, V), 0.0);
  float fresnel = pow(1.0 - ndv, 3.1);
  vec3 skyRefl = mix(toLinear(uSkyZenith) * 1.05, toLinear(uSkyHorizon) * 1.12, clamp(fresnel * 0.85 + 0.22, 0.0, 1.0));
  vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.78 + 0.10, 0.0, 0.86));

  // Sparkling solar specular shimmer & dancing sun-glint highlights across the waves!
  vec3 H = normalize(L + V);
  vec3 sunLin = toLinear(uSunColor);
  float specTight = pow(max(dot(N, H), 0.0), 160.0);
  float specWide = pow(max(dot(N, H), 0.0), 22.0);
  float waveSparkle = pow(clamp(0.5 + n2 * 0.9 + n3 * 0.95, 0.0, 1.0), 10.0) * (0.28 + 0.72 * fresnel);
  float sunAlign = smoothstep(-0.2, 0.9, dot(normalize(vec3(-V.x, 0.0, -V.z)), normalize(vec3(L.x, 0.0, L.z))));
  col += sunLin * (specTight * 2.6 + specWide * 0.36 + waveSparkle * (0.55 + sunAlign * 1.35));

  // Animated frothy white shoreline foam bands
  float shoreWave = sin(vDepth * 5.2 - uTime * 2.8 + n1 * 4.5) * 0.5 + 0.5;
  float shoreBand = (1.0 - smoothstep(0.05, 1.55, vDepth)) * smoothstep(0.26, 0.72, shoreWave);
  float contactFoam = 1.0 - smoothstep(0.0, 0.46, abs(vDepth));
  float foam = clamp(shoreBand * 0.65 + contactFoam * 0.9, 0.0, 1.0);
  col = mix(col, vec3(0.94, 0.97, 1.0), foam * 0.88);

  col = applyAerialFog(col, vWorldPos, uCamPos, uFogColor, uSunDir, uSunColor);
  col = pow(acesToneMap(col * 1.12), vec3(1.0 / 2.2));
  float alpha = clamp(smoothstep(-0.2, 0.45, vDepth) * 0.84 + 0.14 + foam * 0.2, 0.0, 0.96);
  fragColor = vec4(col, alpha);
}
`;

export const FX_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 aColor;
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}
`;

export const FX_FRAG = `#version 300 es
precision highp float;
in vec4 vColor;
uniform vec4 uTint;
out vec4 fragColor;
void main() {
  fragColor = vColor * uTint;
}
`;
