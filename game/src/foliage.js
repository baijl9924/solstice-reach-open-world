// Instanced foliage & world scenery: swaying pines, Mediterranean cypresses, boulders, roadside lanterns, wildflowers, and seabirds.

import { LANDMARKS, WORLD } from './config.js';
import { createRng } from './math.js';
import { MeshBuilder } from './mesh-builder.js';
import { biomeAt, ROAD_SEGMENTS, roadInfoAt, terrainHeight, terrainNormalAt } from './terrain.js';

function createPineMesh() {
  const mb = new MeshBuilder();
  mb.addCylinder(0, -0.4, 0, 0.45, 0.24, 3.2, 6, [0.42, 0.27, 0.16]);
  mb.addCone(0, 2.1, 0, 2.75, 4.4, 7, [0.16, 0.42, 0.22]);
  mb.addCone(0, 4.6, 0, 2.25, 4.0, 7, [0.19, 0.48, 0.25]);
  mb.addCone(0, 7.0, 0, 1.55, 3.3, 7, [0.24, 0.54, 0.28]);
  return mb.build();
}

function createCypressMesh() {
  const mb = new MeshBuilder();
  mb.addCylinder(0, -0.3, 0, 0.34, 0.18, 2.5, 6, [0.45, 0.3, 0.18]);
  mb.addCylinder(0, 1.8, 0, 1.45, 1.65, 3.4, 7, [0.22, 0.48, 0.24]);
  mb.addCone(0, 5.0, 0, 1.65, 4.8, 7, [0.28, 0.55, 0.26]);
  return mb.build();
}

function createRockMesh() {
  const mb = new MeshBuilder();
  mb.addCylinder(0, -0.6, 0, 1.7, 1.35, 1.4, 6, [0.66, 0.63, 0.58]);
  mb.addCone(0.25, 0.75, -0.15, 1.35, 1.25, 6, [0.72, 0.69, 0.63]);
  return mb.build();
}

function createRoadLanternMesh() {
  const mb = new MeshBuilder();
  mb.addCylinder(0, -0.4, 0, 0.19, 0.13, 3.8, 5, [0.44, 0.29, 0.18]);
  mb.addBox(0, 3.65, 0.38, 0.14, 0.14, 0.85, [0.2, 0.22, 0.26]);
  mb.addBox(0, 3.25, 0.72, 0.46, 0.62, 0.46, [1.0, 0.84, 0.44], 0, 1.4);
  mb.addCone(0, 3.56, 0.72, 0.38, 0.28, 5, [0.2, 0.22, 0.26]);
  return mb.build();
}

function createFlowerTuftMesh() {
  const mb = new MeshBuilder();
  mb.addCone(0, 0, 0, 0.55, 0.65, 5, [0.34, 0.64, 0.24]);
  mb.addSphere(0.18, 0.68, 0.1, 0.22, 4, 5, [1.0, 0.84, 0.3], 0.25);
  mb.addSphere(-0.2, 0.56, -0.14, 0.2, 4, 5, [0.98, 0.48, 0.36], 0.2);
  mb.addSphere(-0.04, 0.74, 0.22, 0.18, 4, 5, [1.0, 0.96, 0.84], 0.2);
  return mb.build();
}

function createBirdMesh() {
  const mb = new MeshBuilder();
  const white = [0.98, 0.98, 0.96];
  const tip = [0.26, 0.3, 0.36];
  mb.addBox(0, 0, 0, 0.36, 0.24, 1.1, white);
  mb.addTiltedBox(-0.85, 0.18, 0.05, 1.45, 0.08, 0.52, white, 0, 0, 0.22);
  mb.addTiltedBox(0.85, 0.18, 0.05, 1.45, 0.08, 0.52, white, 0, 0, -0.22);
  mb.addTiltedBox(-1.62, 0.32, 0.08, 0.45, 0.07, 0.4, tip, 0, 0, 0.12);
  mb.addTiltedBox(1.62, 0.32, 0.08, 0.45, 0.07, 0.4, tip, 0, 0, -0.12);
  return mb.build();
}

function tooCloseToLandmark(x, z, pad = 25) {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) < pad) return true;
  }
  // Keep Lantern Harbor ridge overlook & Lighthouse approach vista clear for clean scenic sightlines
  if (Math.hypot(x - (-140), z - 170) < 22) return true;
  if (Math.hypot(x - 134, z - 62) < 24) return true;
  return false;
}

// Instance buffer layout (8 floats per instance): x, y, z, scale, yaw, tintR, tintG, tintB
export function buildFoliageSets() {
  const rng = createRng(WORLD.seed + 77);
  const pineInst = [];
  const cypressInst = [];
  const rockInst = [];
  const flowerInst = [];
  const lanternInst = [];

  // Scatter pines and cypresses organically across meadows, highlands, and alpine ridges
  for (let i = 0; i < 1650; i++) {
    const x = (rng() * 2 - 1) * 320;
    const z = (rng() * 2 - 1) * 310;
    const y = terrainHeight(x, z);
    if (y < 3.4 || y > 54) continue;
    const road = roadInfoAt(x, z);
    if (road.dist < 8.5) continue;
    if (tooCloseToLandmark(x, z, 28)) continue;
    const n = terrainNormalAt(x, z);
    if (n[1] < 0.72) continue;

    const bio = biomeAt(x, z, y);
    const scale = 0.72 + rng() * 0.78;
    const yaw = rng() * Math.PI * 2;
    const shade = 0.86 + rng() * 0.28;

    if (bio.canyon > 0.55) {
      // Sparse arid cypresses near canyon rim & oasis
      if (rng() < 0.22) {
        cypressInst.push(x, y - 0.15, z, scale * 0.95, yaw, shade * 1.05, shade * 0.96, shade * 0.8);
      }
      continue;
    }

    if (bio.alpine > 0.35 || y > 26 || rng() < 0.62) {
      const snowTint = y > 44 ? 1.22 : 1.0;
      pineInst.push(x, y - 0.15, z, scale, yaw, shade * 0.92 * snowTint, shade * 1.02 * snowTint, shade * 0.95 * snowTint);
    } else {
      cypressInst.push(x, y - 0.15, z, scale * 0.9, yaw, shade * 1.04, shade * 1.06, shade * 0.88);
    }
  }

  // Coastal & highland boulders framing cliffs, coves, and ridges
  for (let i = 0; i < 520; i++) {
    const x = (rng() * 2 - 1) * 330;
    const z = (rng() * 2 - 1) * 320;
    const y = terrainHeight(x, z);
    if (y < -0.5 || y > 62) continue;
    const road = roadInfoAt(x, z);
    if (road.dist < 7.2) continue;
    if (tooCloseToLandmark(x, z, 20)) continue;
    const bio = biomeAt(x, z, y);
    const scale = 0.8 + rng() * 2.1;
    const yaw = rng() * Math.PI * 2;
    const rTint = bio.canyon > 0.45 ? [1.14, 0.72, 0.56] : [0.94, 0.93, 0.9];
    rockInst.push(x, y - 0.2, z, scale, yaw, rTint[0], rTint[1], rTint[2]);
  }

  // Sunlit wildflower & grass tufts across emerald meadows, coastal hills, and Azure Gorge rims
  for (let i = 0; i < 1150; i++) {
    const x = (rng() * 2 - 1) * 280;
    const z = (rng() * 2 - 1) * 260;
    const y = terrainHeight(x, z);
    if (y < 3.6 || y > 38) continue;
    const bio = biomeAt(x, z, y);
    if (bio.canyon > 0.42 || bio.alpine > 0.45) continue;
    if (roadInfoAt(x, z).dist < 5.6) continue;
    if (tooCloseToLandmark(x, z, 16)) continue;
    const scale = 0.9 + rng() * 0.85;
    flowerInst.push(x, y - 0.05, z, scale, rng() * Math.PI * 2, 1, 1, 1);
  }

  // Lush hand-dressed pine, cypress, boulder & wildflower clusters along the Azure Gorge canyon slopes
  for (let i = 0; i < 85; i++) {
    const gx = 32 + rng() * 68;
    const gz = -72 + rng() * 44;
    const gy = terrainHeight(gx, gz);
    if (gy < 6 || gy > 34) continue;
    if (roadInfoAt(gx, gz).dist < 7.8) continue;
    const sc = 0.78 + rng() * 0.72;
    const yaw = rng() * Math.PI * 2;
    if (i < 28) {
      pineInst.push(gx, gy - 0.2, gz, sc, yaw, 0.94, 1.04, 0.94);
    } else if (i < 42) {
      cypressInst.push(gx, gy - 0.2, gz, sc * 0.95, yaw, 1.0, 1.05, 0.88);
    } else if (i < 55) {
      rockInst.push(gx, gy - 0.3, gz, 1.0 + rng() * 1.4, yaw, 0.88, 0.84, 0.76);
    } else {
      flowerInst.push(gx, gy - 0.05, gz, 1.05 + rng() * 0.8, yaw, 1, 1, 1);
    }
  }

  // Roadside warm glowing wooden lantern posts lining curves along every road
  const placedLanterns = [];
  for (const seg of ROAD_SEGMENTS) {
    if (seg.isViaduct || seg.isCauseway) continue;
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const len = Math.hypot(dx, dz);
    const nx = -dz / (len || 1);
    const nz = dx / (len || 1);
    const count = Math.max(1, Math.floor(len / 34));
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const side = i % 2 === 0 ? 1 : -1;
      const lx = seg.a.x + dx * t + nx * 6.4 * side;
      const lz = seg.a.z + dz * t + nz * 6.4 * side;
      const ly = terrainHeight(lx, lz);
      if (ly < 1.2) continue;
      if (placedLanterns.some((p) => Math.hypot(p[0] - lx, p[1] - lz) < 18)) continue;
      placedLanterns.push([lx, lz]);
      const yaw = Math.atan2(-nx * side, -nz * side);
      lanternInst.push(lx, ly - 0.1, lz, 1.0, yaw, 1, 1, 1);
    }
  }

  // Circling white seabirds over Sapphire Bay, Harbor, Lighthouse, and Viaduct
  const birds = [];
  const flockCenters = [
    { x: -30, y: 36, z: 145, r: 44 },
    { x: 115, y: 52, z: 62, r: 38 },
    { x: 18, y: 58, z: -15, r: 34 },
    { x: -165, y: 74, z: -26, r: 40 },
    { x: -18, y: 98, z: -220, r: 46 },
  ];
  for (const fc of flockCenters) {
    for (let j = 0; j < 6; j++) {
      birds.push({
        cx: fc.x + (rng() - 0.5) * 18,
        cy: fc.y + (rng() - 0.5) * 10,
        cz: fc.z + (rng() - 0.5) * 18,
        radius: fc.r * (0.65 + rng() * 0.55),
        angle: rng() * Math.PI * 2,
        speed: (0.28 + rng() * 0.22) * (j % 2 === 0 ? 1 : -1),
        scale: 0.9 + rng() * 0.55,
      });
    }
  }

  return {
    sets: [
      { name: 'pines', mesh: createPineMesh(), instances: new Float32Array(pineInst), sway: 0.24 },
      { name: 'cypress', mesh: createCypressMesh(), instances: new Float32Array(cypressInst), sway: 0.18 },
      { name: 'rocks', mesh: createRockMesh(), instances: new Float32Array(rockInst), sway: 0.0 },
      { name: 'flowers', mesh: createFlowerTuftMesh(), instances: new Float32Array(flowerInst), sway: 0.34 },
      { name: 'lanterns', mesh: createRoadLanternMesh(), instances: new Float32Array(lanternInst), sway: 0.0 },
    ],
    birdMesh: createBirdMesh(),
    birds,
  };
}
