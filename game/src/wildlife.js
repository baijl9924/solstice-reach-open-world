// Living aquatic ecosystem for Solstice Reach: gliding ocean manta rays and playfully leaping bay dolphins.

import { createRng } from './math.js';
import { MeshBuilder } from './mesh-builder.js';

export function buildMantaRayMesh() {
  const mb = new MeshBuilder();
  const indigo = [0.1, 0.34, 0.52];
  const cyanEdge = [0.28, 0.86, 0.88];
  const belly = [0.84, 0.94, 0.96];

  // Swept diamond manta ray wings & sculpted central dorsal body
  mb.addBox(0, 0, 0.2, 1.05, 0.28, 2.2, indigo);
  // Swept wingtips (double-sided for clean underwater visibility)
  mb.addTri([0, 0.12, 1.45], [-2.9, 0.06, -0.35], [0, 0.08, -1.1], indigo);
  mb.addTri([0, 0.12, 1.45], [0, 0.08, -1.1], [2.9, 0.06, -0.35], indigo);
  mb.addTri([0, -0.1, 1.45], [0, -0.06, -1.1], [-2.9, 0.04, -0.35], belly);
  mb.addTri([0, -0.1, 1.45], [2.9, 0.04, -0.35], [0, -0.06, -1.1], belly);
  // Luminous cyan wing markings visible through crystal turquoise water
  mb.addTri([-0.45, 0.16, 0.65], [-2.35, 0.1, -0.25], [-0.45, 0.14, -0.55], cyanEdge, 0.65);
  mb.addTri([0.45, 0.16, 0.65], [0.45, 0.14, -0.55], [2.35, 0.1, -0.25], cyanEdge, 0.65);
  // Slender trailing whip tail
  mb.addTiltedBox(0, 0.02, -2.25, 0.12, 0.1, 2.3, indigo);
  return mb.build();
}

export function buildDolphinMesh() {
  const mb = new MeshBuilder();
  const slateBlue = [0.22, 0.48, 0.68];
  const silver = [0.84, 0.92, 0.97];

  // Streamlined arched dolphin body, rostrum nose, dorsal fin, flippers & tail flukes
  mb.addBox(0, 0.12, 0.1, 0.68, 0.62, 2.15, slateBlue);
  mb.addBox(0, -0.14, 0.1, 0.56, 0.24, 1.95, silver);
  mb.addTiltedBox(0, 0.06, 1.45, 0.44, 0.36, 0.85, slateBlue, 0, 0.12);
  mb.addTiltedBox(0, -0.02, 2.02, 0.22, 0.16, 0.58, slateBlue, 0, 0.08);
  // Swept dorsal fin
  mb.addTiltedBox(0, 0.62, -0.15, 0.12, 0.58, 0.62, slateBlue, 0, -0.38);
  // Side pectoral flippers
  mb.addTiltedBox(-0.56, -0.12, 0.35, 0.68, 0.1, 0.38, slateBlue, 0.35, 0, 0.35);
  mb.addTiltedBox(0.56, -0.12, 0.35, 0.68, 0.1, 0.38, slateBlue, -0.35, 0, -0.35);
  // Tapered tail stock & horizontal flukes
  mb.addTiltedBox(0, 0.04, -1.42, 0.32, 0.32, 1.05, slateBlue, 0, -0.12);
  mb.addBox(0, 0.02, -2.02, 1.25, 0.1, 0.52, slateBlue);
  return mb.build();
}

export function createWildlife(seed = 20261226) {
  const rng = createRng(seed);

  // 8 gliding ocean manta rays patrolling Sapphire Bay, Harbor shallows & beside the Prism Light-Bridge
  const mantas = [
    { cx: -14, cz: 174, r: 22, angle: 0.4, speed: 0.26, scale: 1.35 },
    { cx: 18,  cz: 172, r: 26, angle: 2.1, speed: -0.22, scale: 1.55 },
    { cx: -54, cz: 158, r: 16, angle: 1.2, speed: 0.31, scale: 1.25 },
    { cx: 36,  cz: 146, r: 24, angle: 3.6, speed: 0.24, scale: 1.45 },
    { cx: 92,  cz: 150, r: 28, angle: 4.8, speed: -0.25, scale: 1.5 },
    { cx: -28, cz: 210, r: 24, angle: 0.9, speed: 0.21, scale: 1.4 },
    { cx: 88,  cz: 196, r: 20, angle: 2.7, speed: -0.28, scale: 1.3 },
    { cx: 20,  cz: 22,  r: 12, angle: 1.6, speed: 0.34, scale: 1.15 },
  ];

  // 6 leaping bay dolphins arcing playfully near Sapphire Bay, Prism Bridge & Tide Skiff routes
  const dolphins = [
    { cx: 4,   cz: 174, r: 12, angle: 0.45, speed: 0.44, phase: 0.34, scale: 1.4 },
    { cx: 14,  cz: 182, r: 11, angle: 0.85, speed: 0.44, phase: 0.28, scale: 1.32 },
    { cx: -22, cz: 192, r: 16, angle: 2.2,  speed: -0.44, phase: 0.72, scale: 1.22 },
    { cx: 36,  cz: 156, r: 19, angle: 1.4,  speed: 0.42, phase: 0.52, scale: 1.28 },
    { cx: 84,  cz: 144, r: 20, angle: 3.8,  speed: -0.45, phase: 0.85, scale: 1.2 },
    { cx: -48, cz: 186, r: 13, angle: 4.4,  speed: 0.5,  phase: 0.25, scale: 1.18 + rng() * 0.1 },
  ];

  return {
    mantaMesh: buildMantaRayMesh(),
    dolphinMesh: buildDolphinMesh(),
    mantas,
    dolphins,
  };
}

// Evaluate live 3D transforms for all wildlife actors at simulation time `elapsed`.
export function sampleWildlifePose(wildlife, elapsed, emitSplash) {
  const mantaPoses = [];
  for (const m of wildlife.mantas) {
    const a = m.angle + elapsed * m.speed;
    const x = m.cx + Math.cos(a) * m.r;
    const z = m.cz + Math.sin(a) * m.r;
    const dir = Math.sign(m.speed);
    const yaw = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
    const roll = Math.sin(elapsed * 2.2 + m.angle) * 0.14 + dir * 0.12;
    const y = -0.26 + Math.sin(elapsed * 1.6 + m.angle) * 0.1;
    mantaPoses.push({ pos: [x, y, z], yaw, pitch: 0, roll, scale: m.scale });
  }

  const dolphinPoses = [];
  for (const d of wildlife.dolphins) {
    const a = d.angle + elapsed * d.speed;
    const x = d.cx + Math.cos(a) * d.r;
    const z = d.cz + Math.sin(a) * d.r;
    const dir = Math.sign(d.speed);
    const yaw = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir);
    // Periodic playful leaping arc above the waves!
    const cycle = (elapsed * 0.55 + d.phase) % 1;
    let y = -1.1;
    let pitch = 0;
    if (cycle < 0.46) {
      const u = cycle / 0.46; // 0 -> 1 breach arc
      y = -0.85 + Math.sin(u * Math.PI) * 3.85;
      pitch = -Math.cos(u * Math.PI) * 0.78;
      if (emitSplash && (Math.abs(u - 0.12) < 0.025 || Math.abs(u - 0.88) < 0.025)) {
        emitSplash(x, 0.25, z, (Math.random() - 0.5) * 2.5, 3.2, (Math.random() - 0.5) * 2.5, [0.92, 0.98, 1.0], 0.72, 0.65);
      }
    }
    dolphinPoses.push({ pos: [x, y, z], yaw, pitch, roll: dir * 0.15, scale: d.scale });
  }

  return { mantaPoses, dolphinPoses };
}
