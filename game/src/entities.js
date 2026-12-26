// Playable Traveler character (walk/sprint/jump/glide), Zephyr Rover buggy, Tide Skiff sailboat, physics, and 3D meshes.

import { PLAYER_CFG, ROVER_CFG, SKIFF_CFG, WORLD } from './config.js';
import { clamp, lerp, lerpAngle } from './math.js';
import { MeshBuilder } from './mesh-builder.js';
import { surfaceHeightAt, surfaceNormalAt, terrainHeight } from './terrain.js';

export function createTravelerMeshes() {
  // Traveler body + cape + wide-brimmed sun hat + backpack + brass hip lantern
  const body = new MeshBuilder();
  const tealTunic = [0.16, 0.44, 0.52];
  const cream = [0.95, 0.91, 0.82];
  const vermilion = [0.88, 0.25, 0.2];
  const leather = [0.42, 0.26, 0.16];
  const brass = [0.9, 0.7, 0.3];
  const skin = [0.92, 0.76, 0.62];

  // Torso tunic & belt
  body.addBox(0, 1.32, 0, 0.68, 0.92, 0.44, tealTunic);
  body.addBox(0, 0.95, 0, 0.72, 0.18, 0.48, leather);
  body.addBox(0, 0.95, 0.25, 0.18, 0.16, 0.08, brass);
  // Head & neck
  body.addSphere(0, 2.02, 0, 0.29, 6, 8, skin);
  // Broad woven explorer sun-hat with crimson band
  body.addCylinder(0, 2.18, 0, 0.66, 0.62, 0.08, 12, [0.88, 0.76, 0.52]);
  body.addCone(0, 2.25, 0, 0.38, 0.34, 10, [0.86, 0.73, 0.48]);
  body.addCylinder(0, 2.24, 0, 0.38, 0.36, 0.1, 10, vermilion);
  // Leather expedition backpack + bedroll + glowing hip lantern
  body.addBox(0, 1.42, -0.34, 0.56, 0.68, 0.28, leather);
  body.addCylinder(0, 1.8, -0.34, 0.14, 0.14, 0.64, 7, cream);
  body.addBox(0.38, 0.92, -0.05, 0.18, 0.28, 0.18, [1.0, 0.86, 0.46], 0, 1.45);
  // Flowing crimson explorer scarf / cloak draped over shoulders
  body.addBox(0, 1.72, 0, 0.74, 0.2, 0.52, vermilion);
  body.addTiltedBox(0, 1.18, -0.46, 0.62, 1.05, 0.08, vermilion, 0, 0.22);

  // Articulated limbs (legs & arms built at origin so renderer animates swing smoothly)
  const leg = new MeshBuilder();
  leg.addBox(0, -0.36, 0, 0.24, 0.72, 0.26, [0.22, 0.26, 0.34]);
  leg.addBox(0, -0.76, 0.05, 0.26, 0.22, 0.38, leather);

  const arm = new MeshBuilder();
  arm.addBox(0, -0.3, 0, 0.2, 0.62, 0.2, cream);
  arm.addSphere(0, -0.64, 0, 0.11, 4, 6, skin);

  // Sculpted sweeping avian Wind-Glider Wing (curved gull-wing canvas, crimson sun-bands, brass spars & grip bar)
  const glider = new MeshBuilder();
  const gold = [0.94, 0.74, 0.3];
  const teal = [0.16, 0.56, 0.6];
  // Inner swept wing panels
  glider.addTiltedBox(-1.15, 0.06, -0.05, 2.35, 0.08, 1.48, cream, 0.14, 0.04, -0.1);
  glider.addTiltedBox(1.15, 0.06, -0.05, 2.35, 0.08, 1.48, cream, -0.14, 0.04, 0.1);
  // Swept outer crimson-and-gold falcon wingtips
  glider.addTiltedBox(-2.65, 0.2, -0.45, 1.25, 0.07, 1.15, vermilion, 0.32, 0.05, -0.2);
  glider.addTiltedBox(2.65, 0.2, -0.45, 1.25, 0.07, 1.15, vermilion, -0.32, 0.05, 0.2);
  glider.addTiltedBox(-1.95, 0.12, -0.22, 0.42, 0.09, 1.38, gold, 0.22, 0.04, -0.14);
  glider.addTiltedBox(1.95, 0.12, -0.22, 0.42, 0.09, 1.38, gold, -0.22, 0.04, 0.14);
  // Central aerodynamic spine & trailing tail vane
  glider.addBox(0, 0.02, -0.25, 0.45, 0.12, 1.95, teal);
  glider.addBox(0, 0.04, -1.25, 1.25, 0.06, 0.48, vermilion);
  // Brass cross-spars & leather twin handgrip struts
  glider.addBox(0, -0.08, 0.08, 5.4, 0.09, 0.1, brass);
  glider.addTiltedBox(-0.42, -0.42, 0.16, 0.08, 0.72, 0.08, leather, 0, 0, 0.22);
  glider.addTiltedBox(0.42, -0.42, 0.16, 0.08, 0.72, 0.08, leather, 0, 0, -0.22);
  glider.addBox(0, -0.74, 0.16, 0.96, 0.08, 0.08, brass);

  return {
    body: body.build(),
    leg: leg.build(),
    arm: arm.build(),
    glider: glider.build(),
  };
}

export function createRoverMeshes() {
  const chassis = new MeshBuilder();
  const teal = [0.15, 0.54, 0.59];
  const tealDark = [0.1, 0.38, 0.44];
  const cream = [0.95, 0.91, 0.82];
  const brass = [0.86, 0.67, 0.29];
  const vermilion = [0.85, 0.26, 0.2];
  const iron = [0.16, 0.19, 0.24];
  const leather = [0.54, 0.33, 0.19];
  const glass = [0.58, 0.84, 0.92];

  // Lower armored skid plate, suspension arms & side running boards
  chassis.addBox(0, 0.74, 0, 2.05, 0.4, 4.35, iron);
  for (const sx of [-1.22, 1.22]) {
    chassis.addBox(sx, 0.72, 0, 0.34, 0.14, 1.85, iron);
    // Sculpted arched wheel-well fenders (front & rear)
    for (const sz of [1.4, -1.4]) {
      chassis.addBox(sx, 1.38, sz, 0.56, 0.16, 1.12, brass);
      chassis.addTiltedBox(sx, 1.22, sz + 0.62, 0.54, 0.16, 0.44, tealDark, 0, 0.65);
      chassis.addTiltedBox(sx, 1.22, sz - 0.62, 0.54, 0.16, 0.44, tealDark, 0, -0.65);
    }
  }

  // Sculpted two-tone main body hull & sloped hood nose
  chassis.addBox(0, 1.18, -0.1, 2.18, 0.64, 4.05, teal);
  chassis.addBox(0, 1.02, -0.1, 2.24, 0.16, 3.85, cream);
  chassis.addTiltedBox(0, 1.46, 1.48, 1.88, 0.38, 1.48, cream, 0, 0.19);
  chassis.addBox(0, 1.14, 2.16, 1.68, 0.42, 0.16, iron); // Front radiator grille
  // Open cockpit, leather bucket seat, dashboard & steering wheel
  chassis.addBox(0, 1.35, -0.12, 1.48, 0.34, 1.4, [0.12, 0.15, 0.2]);
  chassis.addBox(0, 1.75, -0.6, 1.18, 0.92, 0.26, leather);
  chassis.addBox(0, 1.66, 0.54, 1.42, 0.24, 0.34, iron);
  // Slanted tinted expedition windshield & brass tubular roll-cage
  chassis.addTiltedBox(0, 2.02, 0.52, 1.66, 0.76, 0.08, glass, 0, -0.35, 0, 0.12);
  for (const sx of [-0.92, 0.92]) {
    chassis.addTiltedBox(sx, 2.02, 0.52, 0.11, 1.16, 0.11, brass, 0, -0.35);
    chassis.addBox(sx, 2.02, -0.96, 0.11, 1.18, 0.11, brass);
    chassis.addBox(sx, 2.52, -0.3, 0.11, 0.11, 1.56, brass);
  }
  chassis.addBox(0, 2.52, 0.38, 1.94, 0.13, 0.16, brass);
  chassis.addBox(0, 2.52, -0.96, 1.94, 0.13, 0.16, brass);
  // Roof luggage rack with strapped crimson canvas pack & rolled bedroll
  chassis.addBox(0, 2.68, -0.45, 1.42, 0.32, 0.92, vermilion);
  chassis.addCylinder(0, 2.62, 0.14, 0.14, 0.14, 1.28, 7, cream);
  // Swept twin rear aerodynamic stabilizer fins & dual glowing boost exhaust pipes
  chassis.addTiltedBox(-0.82, 1.82, -1.9, 0.11, 0.86, 1.05, vermilion, 0, -0.24);
  chassis.addTiltedBox(0.82, 1.82, -1.9, 0.11, 0.86, 1.05, vermilion, 0, -0.24);
  for (const sx of [-0.62, 0.62]) {
    // Brass headlamp housing + warm glowing lens
    chassis.addBox(sx, 1.32, 2.06, 0.42, 0.36, 0.34, brass);
    chassis.addBox(sx, 1.32, 2.24, 0.32, 0.26, 0.1, [1.0, 0.93, 0.66], 0, 1.85);
    // Rear glowing exhaust ports + tail lamps
    chassis.addBox(sx, 1.24, -2.14, 0.44, 0.22, 0.16, [1.0, 0.34, 0.18], 0, 1.35);
    chassis.addBox(sx * 0.72, 0.86, -2.18, 0.28, 0.24, 0.36, iron);
    chassis.addBox(sx * 0.72, 0.86, -2.35, 0.2, 0.16, 0.08, [1.0, 0.72, 0.32], 0, 1.65);
  }
  // Front brass bull-bar bumper
  chassis.addBox(0, 0.96, 2.34, 2.05, 0.2, 0.22, brass);

  // Sculpted off-road tire: dark charcoal rubber tread with raised lugs, beveled sidewalls,
  // recessed dark-steel rim dish, and 6-spoke burnished brass alloy hub!
  const wheel = new MeshBuilder();
  const segs = 16;
  const rTread = 0.68, rSide = 0.61, rRim = 0.41, rHub = 0.16;
  const hwTread = 0.25, hwSide = 0.29, hwRim = 0.21;
  const rubberDark = [0.13, 0.15, 0.18];
  const rubberSide = [0.19, 0.21, 0.25];
  const rimDark = [0.11, 0.13, 0.17];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    // Main outer tire tread barrel
    wheel.addQuad([-hwTread, c0 * rTread, s0 * rTread], [-hwTread, c1 * rTread, s1 * rTread], [hwTread, c1 * rTread, s1 * rTread], [hwTread, c0 * rTread, s0 * rTread], rubberDark);

    // Subtle raised rubber tread lugs around the tire
    if (i % 2 === 0) {
      const am = 0.5 * (a0 + a1);
      const rLug = rTread + 0.04;
      const cm = Math.cos(am), sm = Math.sin(am);
      wheel.addTiltedBox(0, cm * rLug, sm * rLug, hwTread * 1.85, 0.07, 0.16, [0.1, 0.11, 0.14], 0, -am, 0);
    }

    // Both left & right beveled tire sidewalls + recessed dark rim wall
    for (const side of [-1, 1]) {
      const xT = side * hwTread, xS = side * hwSide, xR = side * hwRim;
      const q = (p0, p1, p2, p3, col) => side > 0 ? wheel.addQuad(p0, p1, p2, p3, col) : wheel.addQuad(p0, p3, p2, p1, col);
      // Tread bevel to sidewall shoulder
      q([xT, c0 * rTread, s0 * rTread], [xT, c1 * rTread, s1 * rTread], [xS, c1 * rSide, s1 * rSide], [xS, c0 * rSide, s0 * rSide], rubberSide);
      // Sidewall rubber ring down to rim lip
      q([xS, c0 * rSide, s0 * rSide], [xS, c1 * rSide, s1 * rSide], [xS, c1 * rRim, s1 * rRim], [xS, c0 * rRim, s0 * rRim], rubberSide);
      // Recessed dish step inward to dark alloy rim face
      q([xS, c0 * rRim, s0 * rRim], [xS, c1 * rRim, s1 * rRim], [xR, c1 * rRim, s1 * rRim], [xR, c0 * rRim, s0 * rRim], brass);
      // Dark recessed inner rim backing plate
      if (side > 0) {
        wheel.addTri([xR, 0, 0], [xR, c0 * rRim, s0 * rRim], [xR, c1 * rRim, s1 * rRim], rimDark);
      } else {
        wheel.addTri([xR, 0, 0], [xR, c1 * rRim, s1 * rRim], [xR, c0 * rRim, s0 * rRim], rimDark);
      }
      // Outer protruding brass hub center cap
      const xCap = side * (hwRim + 0.06);
      if (side > 0) {
        wheel.addTri([xCap, 0, 0], [xR, c0 * rHub, s0 * rHub], [xR, c1 * rHub, s1 * rHub], brass);
      } else {
        wheel.addTri([xCap, 0, 0], [xR, c1 * rHub, s1 * rHub], [xR, c0 * rHub, s0 * rHub], brass);
      }
    }
  }

  // 6 sculpted recessed brass alloy spokes on both wheel faces
  for (let sp = 0; sp < 6; sp++) {
    const a = (sp / 6) * Math.PI * 2;
    const midR = 0.26;
    for (const side of [-1, 1]) {
      wheel.addTiltedBox(side * (hwRim + 0.02), Math.cos(a) * midR, Math.sin(a) * midR, 0.05, 0.34, 0.075, brass, 0, -a, 0);
    }
  }

  return { chassis: chassis.build(), wheel: wheel.build() };
}

export function createSkiffMesh() {
  const mb = new MeshBuilder();
  const cedar = [0.54, 0.32, 0.18];
  const oakDeck = [0.74, 0.56, 0.36];
  const cream = [0.97, 0.94, 0.85];
  const vermilion = [0.86, 0.25, 0.2];
  const gold = [0.92, 0.72, 0.28];
  const teal = [0.14, 0.52, 0.58];
  const brass = [0.88, 0.68, 0.28];
  const rope = [0.34, 0.24, 0.16];

  // Sculpted tapered wooden boat hull (narrow pointed bow, full beam amidships, tapered stern)
  const hullStations = [
    { z: -2.8, w: 0.72, yBot: 0.12, yTop: 0.96 },
    { z: -1.6, w: 1.15, yBot: -0.05, yTop: 0.9 },
    { z: 0.4,  w: 1.24, yBot: -0.08, yTop: 0.92 },
    { z: 2.1,  w: 0.92, yBot: 0.02, yTop: 1.02 },
    { z: 3.65, w: 0.16, yBot: 0.35, yTop: 1.26 },
  ];
  for (let i = 0; i < hullStations.length - 1; i++) {
    const a = hullStations[i], b = hullStations[i + 1];
    // Starboard & port cedar hull planking + teal upper gunwale stripe
    mb.addQuad([a.w * 0.72, a.yBot, a.z], [b.w * 0.72, b.yBot, b.z], [b.w, b.yTop - 0.18, b.z], [a.w, a.yTop - 0.18, a.z], cedar);
    mb.addQuad([-b.w * 0.72, b.yBot, b.z], [-a.w * 0.72, a.yBot, a.z], [-a.w, a.yTop - 0.18, a.z], [-b.w, b.yTop - 0.18, b.z], cedar);
    mb.addQuad([a.w, a.yTop - 0.18, a.z], [b.w, b.yTop - 0.18, b.z], [b.w * 1.04, b.yTop, b.z], [a.w * 1.04, a.yTop, a.z], teal);
    mb.addQuad([-b.w, b.yTop - 0.18, b.z], [-a.w, a.yTop - 0.18, a.z], [-a.w * 1.04, a.yTop, a.z], [-b.w * 1.04, b.yTop, b.z], teal);
    // Warm honey-oak planked deck
    mb.addQuad([-a.w * 0.92, a.yTop - 0.12, a.z], [a.w * 0.92, a.yTop - 0.12, a.z], [b.w * 0.92, b.yTop - 0.12, b.z], [-b.w * 0.92, b.yTop - 0.12, b.z], oakDeck);
  }
  // Transom stern board, rudder, wooden bench & brass prow finial
  mb.addBox(0, 0.56, -2.82, 1.44, 0.78, 0.18, cedar);
  mb.addBox(0, 0.25, -3.1, 0.14, 0.95, 0.58, cedar);
  mb.addBox(0, 0.92, -0.8, 1.85, 0.14, 0.48, cedar);
  mb.addTiltedBox(0, 1.35, 3.85, 0.16, 0.16, 0.9, brass, 0, -0.35);

  // Curved outrigger cross-booms & tapered side pontoon
  mb.addBox(1.58, 0.84, 0.85, 2.95, 0.15, 0.17, cedar);
  mb.addBox(1.58, 0.84, -0.95, 2.95, 0.15, 0.17, cedar);
  mb.addBox(2.9, 0.36, -0.05, 0.58, 0.48, 4.1, cream);
  mb.addTiltedBox(2.9, 0.45, 2.25, 0.42, 0.38, 0.85, cream, 0, -0.2);
  mb.addBox(2.9, 0.64, -0.05, 0.62, 0.12, 4.15, vermilion);

  // Tall wooden mast, gaff boom, rigging stays & fluttering crimson masthead wind pennant
  mb.addCylinder(0, 0.78, 0.55, 0.14, 0.085, 8.2, 8, cedar);
  mb.addTiltedBox(0.05, 1.95, -1.1, 0.12, 0.12, 3.85, cedar, 0.08, -0.04); // Lower boom
  mb.addTiltedBox(0.18, 7.65, -0.55, 0.1, 0.1, 2.95, cedar, 0.1, 0.36);   // Upper gaff spar
  // Diagonal forestay & backstay lines
  mb.addTiltedBox(0, 4.8, 2.1, 0.04, 7.6, 0.04, rope, 0, -0.4);
  mb.addTiltedBox(0, 4.8, -1.0, 0.04, 7.5, 0.04, rope, 0, 0.42);
  // Fluttering vermilion masthead pennant
  mb.addTri([0, 8.95, 0.55], [0.22, 8.65, -1.35], [0, 8.35, 0.55], vermilion);
  mb.addTri([0, 8.35, 0.55], [0.22, 8.65, -1.35], [0, 8.95, 0.55], vermilion);

  // Gracefully curved, wind-bellied multi-segment billowing canvas sail (6x5 curved cloth mesh!)
  const cols = 6, rows = 5;
  const sailPt = (u, v) => {
    // u = 0 (luff at mast) .. 1 (leech trailing aft), v = 0 (foot) .. 1 (head)
    const chord = 3.9 - v * 1.45;
    const z = 0.48 - u * chord;
    const y = 2.0 + v * (5.95 - u * 0.72) + Math.sin(u * Math.PI) * 0.14;
    // Smooth aerodynamic wind belly curving gently to port/starboard
    const belly = Math.sin(u * Math.PI) * (0.28 + 0.72 * Math.sin(v * Math.PI)) * 0.92 + u * 0.24;
    return [belly, y, z];
  };
  for (let r = 0; r < rows; r++) {
    const v0 = r / rows, v1 = (r + 1) / rows;
    const col = r === 3 ? vermilion : r === 2 ? gold : cream;
    for (let c = 0; c < cols; c++) {
      const u0 = c / cols, u1 = (c + 1) / cols;
      const p00 = sailPt(u0, v0), p10 = sailPt(u1, v0), p11 = sailPt(u1, v1), p01 = sailPt(u0, v1);
      // Double-sided curved cloth so both windward and leeward camera views shade crisply
      mb.addQuad(p00, p10, p11, p01, col);
      mb.addQuad(p00, p01, p11, p10, col);
    }
  }

  // Sculpted brass stern lantern post + warm glowing amber lamp
  mb.addCylinder(0, 0.9, -2.62, 0.09, 0.07, 1.65, 6, brass);
  mb.addBox(0, 2.52, -2.62, 0.42, 0.52, 0.42, [1.0, 0.88, 0.48], 0, 1.55);
  mb.addCone(0, 2.78, -2.62, 0.34, 0.28, 6, brass);

  return mb.build();
}

export function createInitialActors() {
  // Place Traveler on the scenic Lantern Harbor ridge road overlooking the village, bay, and all horizon landmarks!
  const px = -140, pz = 171;
  const py = surfaceHeightAt(px, pz);

  // Place Zephyr Rover right ahead on the ridge road, ready to hop in with [E]
  const rx = -132, rz = 161;
  const ry = surfaceHeightAt(rx, rz);

  // Place Tide Skiff moored cleanly at the Lantern Harbor cross-dock in Sapphire Bay
  const sx = -82, sz = 199;

  return {
    mode: 'foot', // 'foot' | 'rover' | 'skiff'
    player: {
      x: px, y: py, z: pz,
      vx: 0, vy: 0, vz: 0,
      yaw: 0.54,
      grounded: true,
      gliding: false,
      swimming: false,
      stamina: PLAYER_CFG.maxStamina,
      stridePhase: 0,
      speed: 0,
      glideBoost: 0,
    },
    rover: {
      x: rx, y: ry, z: rz,
      vx: 0, vy: 0, vz: 0,
      yaw: 0.62,
      pitch: 0,
      roll: 0,
      speed: 0,
      steer: 0,
      wheelSpin: 0,
      boost: ROVER_CFG.maxBoost,
      boosting: false,
    },
    skiff: {
      x: sx, y: 0.1, z: sz,
      vx: 0, vz: 0,
      yaw: 1.15,
      roll: 0,
      pitch: 0,
      speed: 0,
      boost: 100,
    },
  };
}

export function stepActors(actors, input, camYaw, dt, emitParticle) {
  const { player, rover, skiff } = actors;
  const moveF = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const moveR = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const bound = WORLD.halfSize - 38;

  if (actors.mode === 'foot') {
    let dirX = 0, dirZ = 0;
    if (moveF !== 0 || moveR !== 0) {
      const fX = Math.sin(camYaw), fZ = Math.cos(camYaw);
      const rX = -Math.cos(camYaw), rZ = Math.sin(camYaw);
      dirX = fX * moveF + rX * moveR;
      dirZ = fZ * moveF + rZ * moveR;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;
      player.yaw = lerpAngle(player.yaw, Math.atan2(dirX, dirZ), 11 * dt);
    }

    const groundY = surfaceHeightAt(player.x, player.z);
    const inWater = groundY < -0.55 && player.y <= 0.25;
    player.swimming = inWater;

    const sprinting = input.sprint && player.stamina > 4 && (moveF !== 0 || moveR !== 0) && !inWater;
    if (player.glideBoost > 0) player.glideBoost = Math.max(0, player.glideBoost - dt);
    const maxSpd = player.gliding
      ? PLAYER_CFG.glideSpeed + (player.glideBoost > 0 ? 14.5 : 0)
      : inWater
        ? PLAYER_CFG.swimSpeed
        : sprinting
          ? PLAYER_CFG.sprintSpeed
          : PLAYER_CFG.walkSpeed;

    const targetVx = dirX * maxSpd;
    const targetVz = dirZ * maxSpd;
    const accel = player.grounded ? 14 : 5.5;
    player.vx = lerp(player.vx, targetVx, clamp(accel * dt, 0, 1));
    player.vz = lerp(player.vz, targetVz, clamp(accel * dt, 0, 1));

    // Jump & midair Wind-Glider deployment
    if (input.jumpPressed) {
      if (player.grounded && !inWater) {
        player.vy = PLAYER_CFG.jumpSpeed;
        player.grounded = false;
      } else if (!player.grounded && !inWater && player.stamina > 8) {
        player.gliding = !player.gliding;
      }
    }

    if (player.gliding && (!input.jumpHeld && player.vy < -1.0 && player.stamina <= 0)) {
      player.gliding = false;
    }

    if (inWater) {
      player.gliding = false;
      player.y = lerp(player.y, -0.35, 8 * dt);
      player.vy = 0;
      player.grounded = false;
    } else if (player.gliding) {
      const targetFall = player.glideBoost > 0 ? 1.8 : PLAYER_CFG.glideFall;
      player.vy = lerp(player.vy, targetFall, 4.5 * dt);
      player.stamina = Math.max(0, player.stamina - (player.glideBoost > 0 ? 3 : 10) * dt);
      if (player.stamina <= 1) player.gliding = false;
      // Luminous wind-glider wingtip vapor trails & thermal boost gold sparks!
      if (emitParticle && Math.random() < 0.75) {
        const c = Math.cos(player.yaw), s = Math.sin(player.yaw);
        for (const side of [-2.95, 2.95]) {
          emitParticle(
            player.x + side * c - s * 0.5,
            player.y + 2.85,
            player.z - side * s - c * 0.5,
            -s * 2.5,
            0.25,
            -c * 2.5,
            player.glideBoost > 0 ? [1.0, 0.88, 0.44] : [0.94, 0.98, 1.0],
            player.glideBoost > 0 ? 0.44 : 0.3,
            0.52,
            true,
          );
        }
      }
    } else {
      player.vy -= WORLD.gravity * dt;
    }

    player.x = clamp(player.x + player.vx * dt, -bound, bound);
    player.z = clamp(player.z + player.vz * dt, -bound, bound);
    player.y += player.vy * dt;

    const newGround = surfaceHeightAt(player.x, player.z);
    if (!inWater && player.y <= newGround) {
      player.y = newGround;
      player.vy = 0;
      player.grounded = true;
      player.gliding = false;
    } else if (!inWater && player.y > newGround + 0.35) {
      player.grounded = false;
    }

    if (sprinting) {
      player.stamina = Math.max(0, player.stamina - 18 * dt);
    } else if (!player.gliding) {
      player.stamina = Math.min(PLAYER_CFG.maxStamina, player.stamina + 26 * dt);
    }

    player.speed = Math.hypot(player.vx, player.vz);
    if (player.grounded && player.speed > 0.6) {
      player.stridePhase += player.speed * dt * 1.15;
    }
  } else if (actors.mode === 'rover') {
    const steerInput = -moveR;
    rover.steer = lerp(rover.steer, steerInput * 0.42, 9 * dt);
    const boosting = input.sprint && rover.boost > 4 && moveF > 0;
    rover.boosting = boosting;
    const maxS = boosting ? ROVER_CFG.boostSpeed : ROVER_CFG.maxSpeed;

    if (moveF > 0) {
      rover.speed += (boosting ? ROVER_CFG.accel * 1.65 : ROVER_CFG.accel) * dt;
    } else if (moveF < 0) {
      rover.speed -= (rover.speed > 2 ? ROVER_CFG.brake : ROVER_CFG.accel * 0.65) * dt;
    } else {
      rover.speed *= Math.pow(ROVER_CFG.drag, dt * 60);
    }
    rover.speed = clamp(rover.speed, -13, maxS);

    const turnFactor = clamp(Math.abs(rover.speed) / 8, 0, 1) * (rover.speed >= 0 ? 1 : -1);
    rover.yaw += steerInput * ROVER_CFG.turnRate * turnFactor * dt;

    const fx = Math.sin(rover.yaw), fz = Math.cos(rover.yaw);
    const nextX = clamp(rover.x + fx * rover.speed * dt, -bound, bound);
    const nextZ = clamp(rover.z + fz * rover.speed * dt, -bound, bound);
    const nextSurface = surfaceHeightAt(nextX, nextZ);

    // Prevent driving into deep ocean; shallow wading splashes!
    if (nextSurface < -1.15) {
      rover.speed *= -0.25;
    } else {
      rover.x = nextX;
      rover.z = nextZ;
    }

    const gY = surfaceHeightAt(rover.x, rover.z);
    if (rover.y > gY + 0.15) {
      rover.vy -= WORLD.gravity * dt;
      rover.y += rover.vy * dt;
      if (rover.y <= gY) {
        rover.y = gY;
        rover.vy = 0;
      }
    } else {
      rover.y = lerp(rover.y, gY, clamp(18 * dt, 0, 1));
      rover.vy = 0;
    }

    // Align chassis pitch & roll smoothly with terrain normal
    const n = surfaceNormalAt(rover.x, rover.z);
    const rightX = Math.cos(rover.yaw), rightZ = -Math.sin(rover.yaw);
    const slopeFwd = n[0] * fx + n[2] * fz;
    const slopeSide = n[0] * rightX + n[2] * rightZ;
    rover.pitch = lerp(rover.pitch, Math.asin(clamp(-slopeFwd, -0.5, 0.5)), 8 * dt);
    rover.roll = lerp(rover.roll, Math.asin(clamp(slopeSide, -0.5, 0.5)) - steerInput * clamp(rover.speed / 36, 0, 1) * 0.12, 8 * dt);
    rover.wheelSpin += (rover.speed / 0.68) * dt;

    if (boosting) {
      rover.boost = Math.max(0, rover.boost - 24 * dt);
    } else {
      rover.boost = Math.min(ROVER_CFG.maxBoost, rover.boost + 18 * dt);
    }

    // Tire dust plumes + warm golden boost exhaust sparks!
    if (emitParticle && Math.abs(rover.speed) > 5.5) {
      const rx = Math.cos(rover.yaw), rz = -Math.sin(rover.yaw);
      const isWet = gY < 0.35;
      for (const side of [-1.08, 1.08]) {
        if (Math.random() < 0.82) {
          emitParticle(
            rover.x - fx * 1.95 + rx * side,
            rover.y + 0.45,
            rover.z - fz * 1.95 + rz * side,
            -fx * 3.0 + (Math.random() - 0.5) * 1.5,
            isWet ? 2.2 + Math.random() * 1.4 : 1.25 + Math.random() * 1.1,
            -fz * 3.0 + (Math.random() - 0.5) * 1.5,
            isWet ? [0.88, 0.97, 1.0] : [0.9, 0.83, 0.68],
            isWet ? 0.55 : 0.78,
            0.68 + Math.random() * 0.36,
          );
        }
      }
      if (boosting && Math.random() < 0.9) {
        for (const side of [-0.45, 0.45]) {
          emitParticle(
            rover.x - fx * 2.35 + rx * side,
            rover.y + 0.88,
            rover.z - fz * 2.35 + rz * side,
            -fx * 6.5 + (Math.random() - 0.5) * 0.9,
            0.5 + Math.random() * 0.7,
            -fz * 6.5 + (Math.random() - 0.5) * 0.9,
            [1.0, 0.76, 0.34],
            0.42,
            0.34 + Math.random() * 0.18,
          );
        }
      }
    }

    // Keep player seated inside rover cockpit
    player.x = rover.x;
    player.y = rover.y + 0.95;
    player.z = rover.z;
    player.yaw = rover.yaw;
    player.speed = Math.abs(rover.speed);
    player.grounded = true;
    player.gliding = false;
  } else if (actors.mode === 'skiff') {
    const steerInput = -moveR;
    const boosting = input.sprint && skiff.boost > 4 && moveF > 0;
    const maxS = boosting ? SKIFF_CFG.boostSpeed : SKIFF_CFG.maxSpeed;
    if (moveF > 0) skiff.speed += (boosting ? SKIFF_CFG.accel * 1.5 : SKIFF_CFG.accel) * dt;
    else if (moveF < 0) skiff.speed -= SKIFF_CFG.accel * 0.7 * dt;
    else skiff.speed *= Math.pow(SKIFF_CFG.drag, dt * 60);
    skiff.speed = clamp(skiff.speed, -8, maxS);

    skiff.yaw += steerInput * SKIFF_CFG.turnRate * (0.45 + 0.55 * clamp(Math.abs(skiff.speed) / 14, 0, 1)) * dt;
    const fx = Math.sin(skiff.yaw), fz = Math.cos(skiff.yaw);
    const nx = clamp(skiff.x + fx * skiff.speed * dt, -bound, bound);
    const nz = clamp(skiff.z + fz * skiff.speed * dt, -bound, bound);
    // Keep skiff in navigable water (bed below -0.35m)
    if (terrainHeight(nx, nz) < -0.25) {
      skiff.x = nx;
      skiff.z = nz;
    } else {
      skiff.speed *= -0.3;
    }
    skiff.y = 0.08 + Math.sin(performance.now() * 0.0028 + skiff.x * 0.1) * 0.16;
    skiff.roll = lerp(skiff.roll, -steerInput * 0.22, 5 * dt);
    skiff.pitch = lerp(skiff.pitch, -clamp(skiff.speed / 35, -0.1, 0.15), 5 * dt);

    if (boosting) skiff.boost = Math.max(0, skiff.boost - 22 * dt);
    else skiff.boost = Math.min(100, skiff.boost + 18 * dt);

    if (emitParticle && Math.abs(skiff.speed) > 3.5) {
      const rx = Math.cos(skiff.yaw), rz = -Math.sin(skiff.yaw);
      for (const side of [-0.95, 0.95]) {
        emitParticle(
          skiff.x - fx * 2.4 + rx * side,
          0.22,
          skiff.z - fz * 2.4 + rz * side,
          -fx * 1.5 + rx * side * 2.2,
          0.9 + Math.random() * 0.7,
          -fz * 1.5 + rz * side * 2.2,
          [0.88, 0.98, 1.0],
          0.7,
          0.65,
        );
      }
    }

    player.x = skiff.x;
    player.y = skiff.y + 0.85;
    player.z = skiff.z;
    player.yaw = skiff.yaw;
    player.speed = Math.abs(skiff.speed);
    player.grounded = true;
    player.gliding = false;
  }

  // Gentle idle wave bob on moored Tide Skiff when unoccupied
  if (actors.mode !== 'skiff') {
    skiff.y = 0.06 + Math.sin(performance.now() * 0.0024) * 0.14;
    skiff.roll = Math.sin(performance.now() * 0.0018) * 0.05;
  }
}
