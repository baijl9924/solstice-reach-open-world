// Procedural island heightfield, biome classification, road grading, bridge surfaces, and terrain/water meshes.

import { HARBOR_PIER, LANDMARKS, ROAD_EDGES, ROAD_NODES, VIADUCT, WORLD } from './config.js';
import { clamp, distToSegment2D, fbm2D, lerp, ridgedNoise2D, smoothstep, vec3Norm } from './math.js';

const NODE_MAP = new Map(ROAD_NODES.map((n) => [n.id, n]));

// Precompute road segments with bounding boxes for fast terrain/road queries.
export const ROAD_SEGMENTS = ROAD_EDGES.map(([aId, bId]) => {
  const a = NODE_MAP.get(aId);
  const b = NODE_MAP.get(bId);
  const isViaduct = (aId === 'viaduct_west' && bId === 'viaduct_mid') || (aId === 'viaduct_mid' && bId === 'viaduct_east');
  const isCauseway = aId === 'south_bridge_w' && bId === 'south_bridge_e';
  return {
    a,
    b,
    isViaduct,
    isCauseway,
    minX: Math.min(a.x, b.x) - 18,
    maxX: Math.max(a.x, b.x) + 18,
    minZ: Math.min(a.z, b.z) - 18,
    maxZ: Math.max(a.z, b.z) + 18,
  };
});

function gaussian(x, z, cx, cz, rx, rz, amp) {
  const dx = (x - cx) / rx;
  const dz = (z - cz) / rz;
  return amp * Math.exp(-(dx * dx + dz * dz));
}

function plateauBlend(h, targetY, dist, innerR, outerR) {
  const w = 1 - smoothstep(innerR, outerR, dist);
  return lerp(h, targetY, w);
}

// Evaluate raw natural island elevation before fine roadbed grading.
function rawElevation(x, z) {
  // Base continental shelf fading smoothly into deep sea beyond r ~ 340.
  const r = Math.hypot(x * 0.96, (z + 24) * 1.02);
  let h = -13.5 + 31.0 * Math.exp(-(r * r) / (265 * 265));

  // Primary landmass lobes creating distinct peninsulas, bays, and ridges.
  // 1. SW Lantern Harbor peninsula & coastal ridge overlook
  h += gaussian(x, z, -142, 168, 76, 62, 19.5);
  h += gaussian(x, z, -112, 134, 65, 58, 9.5);
  // 2. West Emerald Highlands & Windmill Citadel bluff
  h += gaussian(x, z, -186, -24, 96, 112, 34.0);
  h += gaussian(x, z, -108, -28, 78, 74, 18.5);
  // 3. Northern Frostpine Alpine Peak & Celestial Observatory
  h += gaussian(x, z, -20, -238, 128, 96, 56.0);
  h += gaussian(x, z, -106, -166, 86, 78, 28.0);
  h += gaussian(x, z, 86, -182, 92, 74, 29.0);
  // 4. Eastern Amber Canyon & Sun-Dial Mesa
  h += gaussian(x, z, 204, -124, 108, 102, 32.0);
  h += gaussian(x, z, 132, -26, 76, 72, 19.0);
  // 5. SE Sunward Headland for Solstice Lighthouse
  h += gaussian(x, z, 162, 46, 76, 74, 27.5);
  h += gaussian(x, z, 118, 78, 52, 44, 11.5);
  // 6. Bonus southern coral islet (Seagull Isle) for sailing adventures
  h += gaussian(x, z, 65, 216, 36, 30, 21.5);

  // Sculpted natural FBM hills + alpine crag ridges.
  const broad = fbm2D(x * 0.0046 + 11.3, z * 0.0046 - 7.1, 4);
  const detail = fbm2D(x * 0.015 - 3.7, z * 0.015 + 5.2, 3);
  const ridges = ridgedNoise2D(x * 0.0065 + 2.1, z * 0.0065 + 9.4, 3);
  const landMask = smoothstep(-5, 16, h);
  h += broad * 8.5 * landMask + detail * 2.1 * landMask;
  const alpineMask = smoothstep(26, 52, h) * smoothstep(-60, -210, z);
  h += (ridges - 0.35) * 16.0 * alpineMask;

  // Carve Sapphire Bay opening to the South so turquoise water shines between Harbor and Lighthouse.
  h -= gaussian(x, z, 18, 164, 96, 72, 24.5);
  h -= gaussian(x, z, -52, 178, 46, 38, 12.5);

  // Carve Azure Gorge: dramatic turquoise river canyon running N-S directly under Sun-Arch Viaduct!
  const riverCenterX = 20 + Math.sin(z * 0.022) * 12;
  const riverDist = Math.abs(x - riverCenterX);
  const gorgeSpan = smoothstep(-152, -96, z) * (1 - smoothstep(92, 135, z));
  const canyonCut = (1 - smoothstep(9, 44, riverDist)) * gorgeSpan;
  h = lerp(h, -4.6, canyonCut * 0.94);

  // Carve small northern turquoise fjord inlet meeting the river gorge.
  h -= gaussian(x, z, 28, -118, 40, 34, 14.0);

  // Level architectural landmark plateaus cleanly so buildings never float or clip.
  // Lantern Harbor village terrace + gentle ridge overlook behind it
  h = plateauBlend(h, 6.2, Math.hypot(x - (-116), z - 146), 17, 42);
  h = plateauBlend(h, 19.2, Math.hypot(x - (-146), z - 176), 11, 28);
  // Solstice Lighthouse headland plateau
  h = plateauBlend(h, 24.0, Math.hypot(x - 154, z - 42), 18, 42);
  // Windmill Citadel terraced bluff
  h = plateauBlend(h, 36.5, Math.hypot(x - (-186), z - (-32)), 20, 46);
  // Celestial Observatory alpine summit
  h = plateauBlend(h, 60.5, Math.hypot(x - (-22), z - (-242)), 20, 46);
  // Sun-Dial Sanctuary amphitheater rim + sunken oasis spring at center
  const sdDist = Math.hypot(x - 210, z - (-136));
  h = plateauBlend(h, 27.5, sdDist, 24, 52);
  const oasisFactor = 1 - smoothstep(6.5, 13.5, sdDist);
  h = lerp(h, -1.2, oasisFactor * 0.85);

  // Viaduct canyon abutment ramps so terrain meets deckY = 22.8 seamlessly at both ends!
  const westRimDist = Math.hypot((x - (-58)) * 0.85, (z - VIADUCT.zCenter) * 1.15);
  h = plateauBlend(h, VIADUCT.deckY - 0.15, westRimDist, 10, 26);
  const eastRimDist = Math.hypot((x - 96) * 0.85, (z - VIADUCT.zCenter) * 1.15);
  h = plateauBlend(h, VIADUCT.deckY - 0.15, eastRimDist, 10, 26);

  // Southern coastal causeway embankments connecting west & east shores across the bay mouth
  const cw = distToSegment2D(x, z, 18, 94, 74, 92);
  if (cw.dist < 14) {
    const cwBlend = 1 - smoothstep(4.2, 13.5, cw.dist);
    h = Math.max(h, lerp(h, 3.15, cwBlend));
  }

  return h;
}

export function roadInfoAt(x, z) {
  let minDist = Infinity;
  let isBridge = false;
  let isCauseway = false;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const hit = distToSegment2D(x, z, s.a.x, s.a.z, s.b.x, s.b.z);
    if (hit.dist < minDist) {
      minDist = hit.dist;
      isBridge = s.isViaduct;
      isCauseway = s.isCauseway;
    }
  }
  const roadWidth = isCauseway ? 5.0 : 4.4;
  const factor = 1 - smoothstep(roadWidth * 0.65, roadWidth * 1.38, minDist);
  return { factor, dist: minDist, isBridge, isCauseway };
}

export function terrainHeight(x, z) {
  let h = rawElevation(x, z);
  const road = roadInfoAt(x, z);
  if (road.factor > 0.01 && !road.isBridge) {
    // Keep roads comfortably above sea level on coastal stretches.
    if (h > -1.5 && h < 2.2) {
      h = lerp(h, 2.35, road.factor * 0.85);
    }
  }
  return h;
}

let activeTransformQuery = null;

export function registerTransformQuery(fn) {
  activeTransformQuery = fn;
}

// Full traversable surface height including Sun-Arch Viaduct deck, Harbor Pier, and raised Prism Light-Bridges.
export function surfaceHeightAt(x, z) {
  let y = terrainHeight(x, z);

  // Sun-Arch Viaduct deck spanning Azure Gorge
  if (x >= VIADUCT.xMin - 4 && x <= VIADUCT.xMax + 4 && Math.abs(z - VIADUCT.zCenter) <= VIADUCT.halfWidth) {
    const edgeFade = smoothstep(VIADUCT.xMin - 4, VIADUCT.xMin + 2, x) * (1 - smoothstep(VIADUCT.xMax - 2, VIADUCT.xMax + 4, x));
    y = Math.max(y, lerp(y, VIADUCT.deckY, edgeFade));
  }

  // Lantern Harbor timber pier jutting into Sapphire Bay
  if (x >= HARBOR_PIER.xMin && x <= HARBOR_PIER.xMax && z >= HARBOR_PIER.zMin && z <= HARBOR_PIER.zMax) {
    // Pier L-shape: main jetty around x=-96.. -86, z=152..194, plus cross-dock z=184..195, x=-106..-72
    const onMainJetty = x >= -96 && x <= -85 && z >= 152 && z <= 194;
    const onCrossDock = x >= -106 && x <= -72 && z >= 184 && z <= 195;
    if (onMainJetty || onCrossDock) {
      y = Math.max(y, HARBOR_PIER.deckY);
    }
  }

  // Dynamically raised Solstice Prism Light-Bridges!
  if (activeTransformQuery) {
    const py = activeTransformQuery(x, z);
    if (py > y) y = py;
  }

  return y;
}

export function isOnBridgeOrPier(x, z) {
  if (x >= VIADUCT.xMin && x <= VIADUCT.xMax && Math.abs(z - VIADUCT.zCenter) <= VIADUCT.halfWidth) return 'viaduct';
  const onMainJetty = x >= -96 && x <= -85 && z >= 152 && z <= 194;
  const onCrossDock = x >= -106 && x <= -72 && z >= 184 && z <= 195;
  if (onMainJetty || onCrossDock) return 'pier';
  if (activeTransformQuery && activeTransformQuery(x, z) > terrainHeight(x, z) + 0.1) return 'prism';
  return null;
}

export function terrainNormalAt(x, z) {
  const e = 1.6;
  const hL = terrainHeight(x - e, z);
  const hR = terrainHeight(x + e, z);
  const hD = terrainHeight(x, z - e);
  const hU = terrainHeight(x, z + e);
  return vec3Norm(hL - hR, 2 * e, hD - hU);
}

export function surfaceNormalAt(x, z) {
  if (isOnBridgeOrPier(x, z)) return [0, 1, 0];
  return terrainNormalAt(x, z);
}

// Compute biome weights: [meadow, canyonSandstone, alpinePine] for shaders and cartography.
export function biomeAt(x, z, y) {
  const canyon = smoothstep(55, 175, x) * smoothstep(55, -75, z);
  const alpine = smoothstep(-70, -175, z) * smoothstep(22, 42, y);
  const meadow = clamp(1 - canyon * 0.85 - alpine * 0.75, 0, 1);
  return { meadow, canyon, alpine };
}

export function regionNameAt(x, z) {
  const y = terrainHeight(x, z);
  if (Math.hypot(x - 65, z - 216) < 48) return 'Seagull Isle';
  if (y < -0.6 && !isOnBridgeOrPier(x, z)) return 'Sapphire Bay';
  let best = null;
  let bestD = 95;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestD) {
      bestD = d;
      best = lm.region;
    }
  }
  if (best) return best;
  if (x > 95 && z < -25) return 'Amber Canyon';
  if (z < -130) return 'Frostpine Ridge';
  if (x < -80 && z < 65) return 'Emerald Highlands';
  if (Math.abs(x - 20) < 55 && z > -105 && z < 85) return 'Azure Gorge';
  return 'Sunward Coast';
}

// Build high-resolution indexed terrain geometry for WebGL2.
// Vertex layout (10 floats): pos(3), norm(3), road(1), canyon(1), alpine(1), ao(1)
export function buildTerrainGeometry() {
  const N = WORLD.gridRes;
  const half = WORLD.halfSize;
  const step = WORLD.size / N;
  const verts = new Float32Array((N + 1) * (N + 1) * 10);
  const heights = new Float32Array((N + 1) * (N + 1));

  for (let iz = 0; iz <= N; iz++) {
    const z = -half + iz * step;
    for (let ix = 0; ix <= N; ix++) {
      const x = -half + ix * step;
      heights[iz * (N + 1) + ix] = terrainHeight(x, z);
    }
  }

  let o = 0;
  for (let iz = 0; iz <= N; iz++) {
    const z = -half + iz * step;
    const iz0 = Math.max(0, iz - 1);
    const iz1 = Math.min(N, iz + 1);
    for (let ix = 0; ix <= N; ix++) {
      const x = -half + ix * step;
      const ix0 = Math.max(0, ix - 1);
      const ix1 = Math.min(N, ix + 1);
      const y = heights[iz * (N + 1) + ix];
      const hL = heights[iz * (N + 1) + ix0];
      const hR = heights[iz * (N + 1) + ix1];
      const hD = heights[iz0 * (N + 1) + ix];
      const hU = heights[iz1 * (N + 1) + ix];
      const norm = vec3Norm(hL - hR, (ix1 - ix0) * step, hD - hU);

      // Subtle crevice ambient occlusion from local concavity.
      const avgN = 0.25 * (hL + hR + hD + hU);
      const ao = clamp(1.0 - Math.max(0, avgN - y) * 0.22, 0.62, 1.0);
      const road = roadInfoAt(x, z);
      const roadPaint = road.isBridge ? 0 : road.factor;
      const bio = biomeAt(x, z, y);

      verts[o++] = x;
      verts[o++] = y;
      verts[o++] = z;
      verts[o++] = norm[0];
      verts[o++] = norm[1];
      verts[o++] = norm[2];
      verts[o++] = roadPaint;
      verts[o++] = bio.canyon;
      verts[o++] = bio.alpine;
      verts[o++] = ao;
    }
  }

  const indices = new Uint32Array(N * N * 6);
  let k = 0;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = iz * (N + 1) + ix;
      const b = a + 1;
      const c = a + (N + 1);
      const d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  return { vertices: verts, indices };
}

// Build animated ocean & river gorge mesh with terrain depth baked into each vertex for crystal turquoise shallows & foam.
// Vertex layout (4 floats): x, y(0), z, waterDepth
export function buildWaterGeometry() {
  const N = 160;
  const span = 1480;
  const half = span * 0.5;
  const step = span / N;
  const verts = new Float32Array((N + 1) * (N + 1) * 4);
  let o = 0;
  for (let iz = 0; iz <= N; iz++) {
    const z = -half + iz * step;
    for (let ix = 0; ix <= N; ix++) {
      const x = -half + ix * step;
      const bedY = Math.abs(x) <= WORLD.halfSize && Math.abs(z) <= WORLD.halfSize ? terrainHeight(x, z) : -16;
      verts[o++] = x;
      verts[o++] = WORLD.seaLevel;
      verts[o++] = z;
      verts[o++] = WORLD.seaLevel - bedY;
    }
  }
  const indices = new Uint32Array(N * N * 6);
  let k = 0;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = iz * (N + 1) + ix;
      const b = a + 1;
      const c = a + (N + 1);
      const d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  return { vertices: verts, indices };
}
