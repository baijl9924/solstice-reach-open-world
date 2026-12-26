// Dynamic world transformations unlocked by Solstice Beacons: raised Prism Light-Bridges,
// converging Solstice Sky-Arc conduits, glowing Thermal Updraft Rings, and Sea Buoy Sprint Gates.

import { LANDMARKS, PRISM_BRIDGES, SEA_BUOYS, THERMAL_RINGS } from './config.js';
import { clamp, lerp, smoothstep } from './math.js';
import { MeshBuilder } from './mesh-builder.js';
import { terrainHeight } from './terrain.js';

export function createTransformState() {
  return {
    bridges: PRISM_BRIDGES.map((b) => ({
      ...b,
      unlocked: false,
      rise: 0, // 0 = submerged, 1 = fully raised
    })),
    thermalRings: THERMAL_RINGS.map((r) => ({
      ...r,
      active: r.alwaysActive,
      cooldown: 0,
    })),
    buoyGates: SEA_BUOYS.map((g) => ({
      ...g,
      passed: false,
      cooldown: 0,
    })),
    thermalCombo: 0,
    thermalComboTimer: 0,
    buoyCombo: 0,
    buoyComboTimer: 0,
    awakening: 0, // 0..1 progressive Solstice Awakening energy (drives aurora & sky-arc intensity)
    skyArcs: [],  // Active parabolic arcs from kindled beacons to Celestial Observatory
  };
}

// Recompute unlocked physical transformations whenever beacon state changes.
export function syncTransformations(transform, beacons, instant = false) {
  const litIds = new Set(beacons.filter((b) => b.lit).map((b) => b.id));
  const litCount = litIds.size;

  for (const br of transform.bridges) {
    const shouldUnlock = br.unlockBeacons.some((id) => litIds.has(id)) || litCount >= br.minBeacons;
    if (shouldUnlock) {
      br.unlocked = true;
      if (instant) br.rise = 1;
    }
  }

  for (const ring of transform.thermalRings) {
    if (ring.alwaysActive || litCount >= ring.minBeacons) {
      ring.active = true;
    }
  }

  const targetAwaken = clamp(litCount / Math.max(1, beacons.length), 0, 1);
  if (instant) transform.awakening = targetAwaken;

  // Build parabolic Solstice Sky-Arc descriptors linking every lit beacon to Celestial Observatory Spire
  const obs = LANDMARKS.find((l) => l.id === 'observatory');
  const obsTopY = terrainHeight(obs.x, obs.z) + 43.8;
  transform.skyArcs = beacons
    .filter((b) => b.lit && b.id !== 'observatory')
    .map((b) => ({
      id: b.id,
      from: [b.x, b.y + 4.5, b.z],
      to: [obs.x, obsTopY, obs.z],
      apexBoost: 56 + Math.hypot(obs.x - b.x, obs.z - b.z) * 0.14,
    }));
}

export function updateTransformations(transform, beacons, dt) {
  const litCount = beacons.filter((b) => b.lit).length;
  const targetAwaken = clamp(litCount / Math.max(1, beacons.length), 0, 1);
  transform.awakening = lerp(transform.awakening, targetAwaken, clamp(dt * 1.4, 0, 1));

  for (const br of transform.bridges) {
    if (br.unlocked && br.rise < 1) {
      br.rise = Math.min(1, br.rise + dt * 0.65);
    }
  }
  for (const r of transform.thermalRings) {
    if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
  }
  for (const g of transform.buoyGates) {
    if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);
  }
  if (transform.thermalComboTimer > 0) {
    transform.thermalComboTimer -= dt;
    if (transform.thermalComboTimer <= 0) transform.thermalCombo = 0;
  }
  if (transform.buoyComboTimer > 0) {
    transform.buoyComboTimer -= dt;
    if (transform.buoyComboTimer <= 0) transform.buoyCombo = 0;
  }
}

// Compute traversable surface height of any raised Prism Light-Bridge at world (x, z); returns -Infinity if off-bridge.
export function prismBridgeHeightAt(transform, x, z) {
  if (!transform) return -Infinity;
  let best = -Infinity;
  for (const br of transform.bridges) {
    if (br.rise < 0.72) continue;
    const dx = br.x1 - br.x0;
    const dz = br.z1 - br.z0;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const rx = x - br.x0, rz = z - br.z0;
    const along = rx * ux + rz * uz;
    if (along < -3.5 || along > len + 3.5) continue;
    const perp = Math.abs(-rx * uz + rz * ux);
    if (perp > br.halfWidth + 0.5) continue;

    const u = clamp(along / len, 0, 1);
    const arch = Math.sin(u * Math.PI) * br.archLift;
    const ramp = smoothstep(0.0, 0.14, u) * (1 - smoothstep(0.86, 1.0, u));
    const endY = lerp(br.y0, br.y1, u);
    const deckY = lerp(endY, br.deckY + arch, ramp) - (1 - br.rise) * 8.0;
    if (deckY > best) best = deckY;
  }
  return best;
}

// Procedural 3D solid stone pylon & brass arch frame mesh for a Prism Light-Bridge (built in bridge-local coordinates).
export function buildPrismBridgeSolidMesh(br) {
  const mb = new MeshBuilder();
  const dx = br.x1 - br.x0, dz = br.z1 - br.z0;
  const len = Math.hypot(dx, dz);
  const segs = Math.max(8, Math.round(len / 9.5));
  const hw = br.halfWidth;
  const stone = [0.89, 0.85, 0.77];
  const stoneDark = [0.5, 0.52, 0.56];
  const brass = [0.9, 0.72, 0.3];
  const prismCore = [0.42, 0.94, 0.96];
  const goldGlow = [1.0, 0.88, 0.46];

  const yAt = (u) => {
    const arch = Math.sin(u * Math.PI) * br.archLift;
    const ramp = smoothstep(0.0, 0.14, u) * (1 - smoothstep(0.86, 1.0, u));
    return lerp(lerp(br.y0, br.y1, u), br.deckY + arch, ramp);
  };

  // Sculpted glowing stone & crystal roadway deck planks + side curbs
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs, um = 0.5 * (u0 + u1);
    const z0 = u0 * len, z1 = u1 * len, zm = um * len;
    const segLen = z1 - z0;
    const ym = yAt(um);
    const pitch = Math.atan2(yAt(u1) - yAt(u0), segLen);

    // Main translucent-look luminous prism roadway slab + carved stone side trim
    mb.addTiltedBox(0, ym - 0.36, zm, hw * 1.72, 0.65, segLen * 1.04, stone, 0, -pitch);
    mb.addTiltedBox(0, ym + 0.02, zm, hw * 1.12, 0.12, segLen * 0.96, prismCore, 0, -pitch, 0, 0.88);
    mb.addTiltedBox(0, ym + 0.05, zm, 0.52, 0.1, segLen * 0.92, goldGlow, 0, -pitch, 0, 1.15);

    // Side brass curb rails & glowing rune pilasters on alternating spans
    for (const side of [-1, 1]) {
      mb.addTiltedBox(side * (hw - 0.35), ym + 0.25, zm, 0.65, 0.52, segLen * 1.02, brass, 0, -pitch);
    }

    if (i > 0 && i < segs && i % 2 === 0) {
      // Sculpted underwater stone piers + tall luminous crystal gate pilasters framing the crossing
      const pierH = ym + 7.5;
      for (const side of [-1, 1]) {
        const px = side * (hw + 0.2);
        mb.addBox(px, ym - pierH * 0.5, z0, 1.45, pierH, 1.65, stoneDark);
        mb.addBox(px, ym + 1.5, z0, 1.25, 3.0, 1.25, stone);
        mb.addBox(px, ym + 3.45, z0, 0.72, 1.15, 0.72, prismCore, 0, 1.45);
        mb.addCone(px, ym + 4.05, z0, 0.62, 0.78, 6, brass);
      }
    }
  }

  // Grand entry & exit gate obelisks at both ends of the Prism Light-Bridge
  for (const endU of [0.03, 0.97]) {
    const ez = endU * len;
    const ey = yAt(endU);
    for (const side of [-1, 1]) {
      const px = side * (hw + 0.8);
      mb.addCylinder(px, ey - 3.0, ez, 1.55, 1.05, 8.6, 8, stone);
      mb.addCylinder(px, ey + 5.6, ez, 0.85, 0.15, 2.6, 6, goldGlow, 1.55);
      mb.addTorusRing(px, ey + 5.4, ez, 1.25, 0.14, 14, 5, brass);
    }
  }
  return mb.build();
}

// Sculpted floating nautical Sea Buoy Gate pair (for Tide Skiff sprint runs).
export function buildBuoyGateMesh() {
  const mb = new MeshBuilder();
  const vermilion = [0.88, 0.26, 0.2];
  const ivory = [0.96, 0.93, 0.84];
  const brass = [0.9, 0.72, 0.3];
  const glow = [0.38, 0.96, 0.94];
  const halfGap = 9.5;

  for (const side of [-1, 1]) {
    const x = side * halfGap;
    mb.addCylinder(x, -0.5, 0, 1.35, 1.15, 1.3, 10, vermilion);
    mb.addCylinder(x, 0.8, 0, 1.05, 0.78, 1.1, 10, ivory);
    mb.addCylinder(x, 1.9, 0, 0.78, 0.42, 1.4, 8, vermilion);
    mb.addCylinder(x, 3.3, 0, 0.14, 0.1, 2.2, 6, brass);
    mb.addSphere(x, 5.65, 0, 0.62, 6, 8, glow, 1.6);
    // Floating fluttering signal pennant
    mb.addTri([x, 5.1, 0], [x - side * 1.9, 4.7, 0.25], [x, 4.15, 0], [1.0, 0.82, 0.28]);
    mb.addTri([x, 4.15, 0], [x - side * 1.9, 4.7, 0.25], [x, 5.1, 0], [1.0, 0.82, 0.28]);
  }
  return mb.build();
}

// Glowing golden rotating Thermal Updraft Sky-Ring for Wind-Glider boost chains.
export function buildThermalRingFx() {
  const verts = [];
  const indices = [];
  const segs = 28;
  const rOuter = 6.2, rInner = 4.6;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    // Outer soft golden halo, bright cream-gold core ring, inner cyan-gold updraft edge
    verts.push(c * rOuter, s * rOuter, 0, 1.0, 0.72, 0.24, 0.0);
    verts.push(c * 5.45, s * 5.45, 0.45, 1.0, 0.94, 0.56, 0.92);
    verts.push(c * 5.45, s * 5.45, -0.45, 1.0, 0.86, 0.38, 0.85);
    verts.push(c * rInner, s * rInner, 0, 0.55, 0.98, 0.92, 0.28);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 4;
    indices.push(k, k + 1, k + 4, k + 4, k + 1, k + 5);
    indices.push(k + 1, k + 3, k + 5, k + 5, k + 3, k + 7);
    indices.push(k, k + 4, k + 2, k + 2, k + 4, k + 6);
    indices.push(k + 2, k + 6, k + 3, k + 3, k + 6, k + 7);
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(indices) };
}

// Build a shimmering parabolic Solstice Sky-Arc ribbon connecting world point `from` to `to`.
export function buildSkyArcFx(from, to, apexBoost = 68) {
  const steps = 28;
  const verts = [];
  const indices = [];
  const dx = to[0] - from[0], dz = to[2] - from[2];
  const len = Math.hypot(dx, dz) || 1;
  // Perpendicular horizontal ribbon width vector
  const px = -dz / len, pz = dx / len;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = lerp(from[0], to[0], t);
    const z = lerp(from[2], to[2], t);
    const y = lerp(from[1], to[1], t) + Math.sin(t * Math.PI) * apexBoost;
    const w = 1.65 + Math.sin(t * Math.PI) * 1.45;
    const edgeA = Math.sin(t * Math.PI) * 0.22;
    const coreA = 0.28 + Math.sin(t * Math.PI) * 0.58;
    // Cross-section ribbon (horizontal + vertical cruciform for visibility from every angle!)
    verts.push(x - px * w, y, z - pz * w, 1.0, 0.78, 0.34, 0.0);
    verts.push(x, y, z, 1.0, 0.96, 0.68, coreA);
    verts.push(x + px * w, y, z + pz * w, 0.42, 0.96, 0.94, edgeA);
    verts.push(x, y + w * 0.95, z, 1.0, 0.84, 0.42, 0.0);
    verts.push(x, y - w * 0.95, z, 0.42, 0.96, 0.94, 0.0);
  }
  for (let i = 0; i < steps; i++) {
    const k = i * 5;
    // Horizontal luminous band
    indices.push(k, k + 1, k + 5, k + 5, k + 1, k + 6);
    indices.push(k + 1, k + 2, k + 6, k + 6, k + 2, k + 7);
    // Vertical luminous band
    indices.push(k + 3, k + 1, k + 8, k + 8, k + 1, k + 6);
    indices.push(k + 1, k + 4, k + 6, k + 6, k + 4, k + 9);
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(indices) };
}
