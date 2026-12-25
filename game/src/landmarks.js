// Procedural 3D architecture for the 6 iconic landmarks, southern causeway, Seagull Isle arch, and animated rotors.

import { HARBOR_PIER, LANDMARKS, VIADUCT } from './config.js';
import { MeshBuilder } from './mesh-builder.js';
import { terrainHeight } from './terrain.js';

const C = {
  stoneWarm: [0.84, 0.79, 0.69],
  stoneDark: [0.56, 0.53, 0.49],
  stoneSand: [0.85, 0.68, 0.47],
  redRock: [0.76, 0.42, 0.28],
  redRockDark: [0.56, 0.28, 0.2],
  marble: [0.92, 0.91, 0.88],
  slate: [0.24, 0.29, 0.36],
  cobalt: [0.16, 0.38, 0.68],
  brass: [0.88, 0.68, 0.28],
  wood: [0.48, 0.31, 0.19],
  woodLight: [0.66, 0.48, 0.31],
  ivory: [0.95, 0.92, 0.85],
  vermilion: [0.84, 0.26, 0.2],
  terracotta: [0.78, 0.35, 0.22],
  ochre: [0.88, 0.64, 0.26],
  teal: [0.18, 0.54, 0.56],
  canvas: [0.96, 0.93, 0.82],
  glowWarm: [1.0, 0.86, 0.48],
  glowGold: [1.0, 0.92, 0.58],
  iron: [0.18, 0.2, 0.24],
};

function addBeaconPedestal(mb, x, y, z) {
  mb.addCylinder(x, y - 0.6, z, 3.2, 2.7, 1.2, 8, C.stoneDark);
  mb.addCylinder(x, y + 0.6, z, 2.1, 1.6, 1.1, 8, C.stoneWarm);
  mb.addCylinder(x, y + 1.7, z, 1.45, 1.85, 0.9, 8, C.brass);
  // Four carved brazier horns
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    mb.addTiltedBox(x + Math.cos(a) * 1.65, y + 2.5, z + Math.sin(a) * 1.65, 0.38, 1.35, 0.38, C.brass, -a, 0.28);
  }
}

function addLanternPost(mb, x, y, z, height = 4.6) {
  mb.addCylinder(x, y - 0.3, z, 0.22, 0.15, height, 6, C.wood);
  mb.addBox(x, y + height - 0.2, z + 0.45, 0.16, 0.16, 1.0, C.iron);
  mb.addBox(x, y + height - 0.65, z + 0.82, 0.52, 0.68, 0.52, C.glowWarm, 0, 1.35);
  mb.addCone(x, y + height - 0.3, z + 0.82, 0.45, 0.32, 6, C.iron);
}

function buildLanternHarbor(mb) {
  const cx = -116, cz = 146;
  const baseY = terrainHeight(cx, cz);

  // Paved stone town plaza & central compass fountain
  mb.addCylinder(cx, baseY - 0.8, cz, 14.5, 14.0, 1.05, 16, C.stoneWarm);
  mb.addCylinder(cx, baseY + 0.25, cz, 4.2, 3.8, 0.95, 12, C.stoneDark);
  mb.addCylinder(cx, baseY + 0.95, cz, 3.4, 3.4, 0.25, 12, [0.22, 0.72, 0.74], 0.25);
  mb.addCylinder(cx, baseY + 0.6, cz, 0.85, 0.42, 4.4, 8, C.brass);
  mb.addSphere(cx, baseY + 5.2, cz, 0.65, 6, 8, C.glowGold, 1.2);

  // Coastal Mediterranean cottages arranged around the harbor amphitheater
  // (tucked cleanly below the ridge overlook so the hero cover road & Zephyr Rover have a clear bay vista)
  const houses = [
    { x: -136, z: 138, w: 9.2, h: 6.0, d: 7.4, yaw: 0.42, wall: C.ivory, roof: C.terracotta, shut: C.teal },
    { x: -128, z: 125, w: 7.6, h: 5.2, d: 6.5, yaw: 0.15, wall: [0.94, 0.88, 0.76], roof: C.vermilion, shut: C.ochre },
    { x: -112, z: 123, w: 8.4, h: 6.4, d: 6.8, yaw: -0.18, wall: C.ivory, roof: C.ochre, shut: C.teal },
    { x: -96, z: 132, w: 7.8, h: 5.4, d: 6.4, yaw: -0.62, wall: [0.92, 0.86, 0.78], roof: C.terracotta, shut: C.vermilion },
    { x: -146, z: 147, w: 8.2, h: 5.6, d: 7.0, yaw: 0.85, wall: [0.95, 0.9, 0.8], roof: C.terracotta, shut: C.teal },
    { x: -118, z: 162, w: 7.2, h: 4.8, d: 6.2, yaw: 1.48, wall: C.ivory, roof: C.teal, shut: C.ochre },
    { x: -152, z: 158, w: 7.6, h: 6.0, d: 6.8, yaw: 0.65, wall: [0.93, 0.87, 0.74], roof: C.vermilion, shut: C.teal },
  ];
  const chimneys = [];
  for (const h of houses) {
    const hy = terrainHeight(h.x, h.z) - 0.7;
    mb.addPitchedHouse(h.x, hy, h.z, h.w, h.h, h.d, h.yaw, h.wall, h.roof, C.stoneDark, 0.88, h.shut);
    // Dressed stone chimney + terracotta chimney pot
    const chX = h.x + Math.cos(h.yaw) * (h.w * 0.25);
    const chZ = h.z - Math.sin(h.yaw) * (h.w * 0.25);
    const chTopY = hy + h.h + 3.85;
    mb.addBox(chX, hy + h.h + 2.4, chZ, 1.12, 2.7, 1.12, C.stoneWarm, h.yaw);
    mb.addBox(chX, chTopY - 0.15, chZ, 1.32, 0.24, 1.32, C.stoneDark, h.yaw);
    mb.addCylinder(chX, chTopY, chZ, 0.26, 0.22, 0.55, 6, C.terracotta);
    chimneys.push([chX, chTopY + 0.65, chZ]);
  }

  // Harbor market stalls with vibrant two-tone striped awnings & goods crates
  const stalls = [
    { x: -105, z: 154, yaw: -0.45, color: C.vermilion, stripe: C.canvas },
    { x: -124, z: 150, yaw: 0.6, color: C.teal, stripe: C.ochre },
    { x: -108, z: 136, yaw: -0.8, color: C.ochre, stripe: C.ivory },
  ];
  for (const st of stalls) {
    const sy = terrainHeight(st.x, st.z);
    mb.addBox(st.x, sy + 0.7, st.z, 3.6, 1.2, 1.65, C.wood, st.yaw);
    mb.addTiltedBox(st.x, sy + 2.88, st.z, 3.9, 0.22, 2.4, st.color, st.yaw, 0.2);
    mb.addTiltedBox(st.x, sy + 2.94, st.z, 1.3, 0.22, 2.44, st.stripe, st.yaw, 0.2);
    for (const px of [-1.55, 1.55]) {
      const c = Math.cos(st.yaw), s = Math.sin(st.yaw);
      mb.addCylinder(st.x + px * c, sy, st.z - px * s, 0.11, 0.11, 2.95, 5, C.woodLight);
    }
  }

  // Wooden Harbor Pier jutting into Sapphire Bay (matches HARBOR_PIER collision deckY = 1.75)
  const py = HARBOR_PIER.deckY;
  mb.addBox(-90.5, py - 0.28, 173, 11.0, 0.56, 42.0, C.woodLight);
  mb.addBox(-89.0, py - 0.28, 189.5, 34.0, 0.56, 11.0, C.woodLight);
  for (let z = 156; z <= 194; z += 7.5) {
    mb.addCylinder(-95.2, -5.5, z, 0.42, 0.38, py + 6.4, 7, C.wood);
    mb.addCylinder(-85.8, -5.5, z, 0.42, 0.38, py + 6.4, 7, C.wood);
  }
  for (const x of [-104.5, -96, -82, -73.5]) {
    mb.addCylinder(x, -5.5, 184.5, 0.44, 0.4, py + 6.4, 7, C.wood);
    mb.addCylinder(x, -5.5, 194.2, 0.44, 0.4, py + 6.4, 7, C.wood);
  }
  // Dockside warm lantern posts & festive seaside pennant bunting lines
  addLanternPost(mb, -95.2, py, 162, 4.6);
  addLanternPost(mb, -85.8, py, 176, 4.6);
  addLanternPost(mb, -104.5, py, 193.5, 4.6);
  addLanternPost(mb, -73.5, py, 193.5, 4.6);
  const buntingSpans = [
    [[-95.2, py + 4.2, 162], [-85.8, py + 4.2, 176]],
    [[-104.5, py + 4.2, 193.5], [-73.5, py + 4.2, 193.5]],
    [[-122, baseY + 4.2, 140], [-108, baseY + 4.2, 146]],
  ];
  const penCols = [C.vermilion, C.ochre, C.teal, C.canvas];
  for (const [pA, pB] of buntingSpans) {
    const flags = 8;
    for (let i = 0; i < flags; i++) {
      const t0 = i / flags, t1 = (i + 0.85) / flags, tm = 0.5 * (t0 + t1);
      const sag = (t) => -Math.sin(t * Math.PI) * 0.9;
      const a = [pA[0] + (pB[0] - pA[0]) * t0, pA[1] + sag(t0), pA[2] + (pB[2] - pA[2]) * t0];
      const b = [pA[0] + (pB[0] - pA[0]) * t1, pA[1] + sag(t1), pA[2] + (pB[2] - pA[2]) * t1];
      const tip = [pA[0] + (pB[0] - pA[0]) * tm, pA[1] + sag(tm) - 0.95, pA[2] + (pB[2] - pA[2]) * tm];
      const col = penCols[i % penCols.length];
      mb.addTri(a, b, tip, col);
      mb.addTri(b, a, tip, col);
    }
  }

  // Trailhead expedition signpost at the ridge overlook road
  const sX = -134, sZ = 164, sY = terrainHeight(sX, sZ);
  mb.addCylinder(sX, sY - 0.4, sZ, 0.22, 0.18, 4.2, 6, C.wood);
  mb.addBox(sX + 0.85, sY + 3.45, sZ - 0.2, 2.2, 0.48, 0.14, C.woodLight, 0.32);
  mb.addBox(sX - 0.5, sY + 2.85, sZ - 0.7, 2.1, 0.48, 0.14, C.ochre, -0.58);
  return chimneys;
}

function buildSolsticeLighthouse(mb) {
  const cx = 154, cz = 42;
  const y = terrainHeight(cx, cz);

  // Octagonal cliffside stone bastion
  mb.addCylinder(cx, y - 6.0, cz, 12.2, 10.4, 8.2, 10, C.stoneDark);
  mb.addCylinder(cx, y + 2.2, cz, 9.8, 9.4, 1.4, 10, C.stoneWarm);

  // Towering 36m striped ivory & vermilion cylindrical tower (5 iconic horizontal bands)
  const bands = [
    { y0: 3.4, h: 6.4, r0: 6.1, r1: 5.4, col: C.ivory },
    { y0: 9.8, h: 6.2, r0: 5.4, r1: 4.7, col: C.vermilion },
    { y0: 16.0, h: 6.2, r0: 4.7, r1: 4.1, col: C.ivory },
    { y0: 22.2, h: 6.0, r0: 4.1, r1: 3.55, col: C.vermilion },
    { y0: 28.2, h: 4.4, r0: 3.55, r1: 3.25, col: C.ivory },
  ];
  for (const b of bands) {
    mb.addCylinder(cx, y + b.y0, cz, b.r0, b.r1, b.h, 14, b.col);
  }

  // Iron gallery balcony + railing
  mb.addCylinder(cx, y + 32.4, cz, 3.4, 4.9, 1.2, 14, C.iron);
  mb.addCylinder(cx, y + 33.6, cz, 4.9, 4.9, 0.55, 14, C.iron);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    mb.addCylinder(cx + Math.cos(a) * 4.65, y + 34.1, cz + Math.sin(a) * 4.65, 0.11, 0.11, 1.45, 5, C.iron);
  }
  mb.addTorusRing(cx, y + 35.5, cz, 4.65, 0.14, 16, 5, C.brass);

  // Glowing golden Fresnel lantern glass dome + iron mullions + radiant inner lens core
  mb.addCylinder(cx, y + 34.1, cz, 3.05, 3.05, 4.4, 14, [1.0, 0.88, 0.52], 1.55);
  mb.addDome(cx, y + 38.4, cz, 3.05, 5, 14, [1.0, 0.92, 0.62], 1.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mb.addCylinder(cx + Math.cos(a) * 3.12, y + 34.1, cz + Math.sin(a) * 3.12, 0.14, 0.14, 4.5, 5, C.iron);
  }
  mb.addTorusRing(cx, y + 36.4, cz, 3.15, 0.14, 16, 5, C.brass);

  // Conical slate roof cupola & golden weathervane finial
  mb.addCone(cx, y + 39.2, cz, 3.85, 5.2, 14, C.slate);
  mb.addCylinder(cx, y + 44.0, cz, 0.24, 0.08, 3.4, 6, C.brass);
  mb.addSphere(cx, y + 44.8, cz, 0.65, 6, 8, C.brass, 0.55);

  // Keeper's coastal stone cottage right beside the lighthouse
  const ky = terrainHeight(cx - 11.5, cz - 7.5) - 0.6;
  mb.addPitchedHouse(cx - 11.5, ky, cz - 7.5, 9.4, 5.6, 7.2, 0.65, C.ivory, C.vermilion, C.stoneDark, 0.85);

  // Solstice Beacon Brazier pedestal
  const lm = LANDMARKS.find((l) => l.id === 'lighthouse');
  const bx = lm.x + lm.beaconOffset[0], bz = lm.z + lm.beaconOffset[2];
  addBeaconPedestal(mb, bx, terrainHeight(bx, bz), bz);
}

function buildWindmillCitadel(mb) {
  const cx = -186, cz = -32;
  const y = terrainHeight(cx, cz);

  // Tiered circular citadel bastion walls
  mb.addCylinder(cx, y - 6.0, cz, 19.5, 18.2, 8.8, 16, C.stoneWarm);
  mb.addCylinder(cx, y + 2.8, cz, 15.0, 14.2, 3.0, 16, C.stoneDark);
  // Battlement merlons around the bastion rim
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    mb.addBox(cx + Math.cos(a) * 17.6, y + 3.4, cz + Math.sin(a) * 17.6, 2.2, 1.5, 1.4, C.stoneWarm, -a);
  }

  // Grand central tapered limestone Windmill Tower
  mb.addCylinder(cx, y + 5.6, cz, 8.4, 5.1, 22.0, 12, C.ivory);
  mb.addCylinder(cx, y + 5.6, cz, 8.8, 8.4, 3.6, 12, C.stoneDark);
  mb.addCone(cx, y + 27.4, cz, 5.9, 7.2, 12, C.teal);
  mb.addCylinder(cx, y + 34.0, cz, 0.28, 0.1, 3.8, 6, C.brass);
  // Warm arched windows on tower
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    mb.addBox(cx + Math.cos(a) * 6.8, y + 14.0, cz + Math.sin(a) * 6.8, 1.4, 2.4, 0.6, C.glowWarm, -a, 0.9);
  }

  // Flanking secondary windmill on southern terrace
  const sx = cx - 15.5, sz = cz + 14.0;
  const sy = terrainHeight(sx, sz);
  mb.addCylinder(sx, sy - 4.0, sz, 6.2, 3.9, 17.5, 10, C.stoneWarm);
  mb.addCone(sx, sy + 13.4, sz, 4.6, 5.4, 10, C.terracotta);

  // Vermilion banner flagpoles on citadel overlook
  for (const [fx, fz] of [[cx + 15.5, cz + 4.5], [cx + 8.5, cz + 15.5]]) {
    const fy = terrainHeight(fx, fz);
    mb.addCylinder(fx, fy - 0.5, fz, 0.18, 0.12, 9.2, 6, C.wood);
    mb.addBox(fx + 1.4, fy + 7.8, fz, 2.6, 1.4, 0.12, C.vermilion, 0.25);
  }

  const lm = LANDMARKS.find((l) => l.id === 'windmill');
  const bx = lm.x + lm.beaconOffset[0], bz = lm.z + lm.beaconOffset[2];
  addBeaconPedestal(mb, bx, terrainHeight(bx, bz), bz);
}

function buildSunArchViaduct(mb) {
  const { xMin, xMax, zCenter, halfWidth, deckY, arches } = VIADUCT;
  const span = xMax - xMin;
  const archSpan = span / arches;
  const width = halfWidth * 2;

  // Roadway slab
  mb.addBox((xMin + xMax) * 0.5, deckY - 0.85, zCenter, span + 12, 1.7, width, C.stoneSand);
  // Darker paved central driving strip
  mb.addBox((xMin + xMax) * 0.5, deckY + 0.03, zCenter, span + 10, 0.08, width - 2.6, [0.76, 0.64, 0.48]);

  // Low stone parapet walls, glowing braziers & colorful fluttering heraldic pennant standards along both sides
  const bannerCols = [C.vermilion, C.teal, C.ochre];
  for (const side of [-1, 1]) {
    const pz = zCenter + side * (halfWidth - 0.55);
    mb.addBox((xMin + xMax) * 0.5, deckY + 0.72, pz, span + 6, 1.35, 1.05, C.stoneWarm);
    let postIdx = 0;
    for (let x = xMin + 4; x <= xMax - 4; x += 15) {
      mb.addBox(x, deckY + 1.55, pz, 1.8, 1.1, 1.35, C.stoneSand);
      mb.addBox(x, deckY + 2.45, pz, 0.9, 0.95, 0.9, C.glowWarm, 0, 1.25);
      mb.addCone(x, deckY + 2.95, pz, 0.78, 0.55, 4, C.brass);
      // Tall brass-tipped pennant standard on alternating bridge posts
      if (postIdx % 2 === 0 && Math.abs(x - 20) > 10) {
        const bCol = bannerCols[(postIdx + (side > 0 ? 0 : 1)) % bannerCols.length];
        const poleZ = pz + side * 0.65;
        mb.addCylinder(x, deckY + 1.2, poleZ, 0.11, 0.08, 6.2, 6, C.wood);
        mb.addSphere(x, deckY + 7.5, poleZ, 0.22, 5, 6, C.brass);
        // Fluttering tapered pennant flag angled softly in the canyon wind
        const fyTop = deckY + 7.25, fyBot = deckY + 5.75;
        const p0 = [x, fyTop, poleZ], p1 = [x, fyBot, poleZ];
        const pMid = [x - 1.5, fyTop - 0.4, poleZ + side * 0.65];
        const pTip = [x - 3.2, fyTop - 0.85, poleZ + side * 1.1];
        mb.addTri(p0, p1, pTip, bCol);
        mb.addTri(p1, p0, pTip, bCol);
        mb.addTri(p0, pMid, pTip, C.ochre);
      }
      postIdx++;
    }
  }

  // Six massive tapered masonry piers rooted into Azure Gorge riverbed + sculpted arch spandrels
  for (let i = 0; i <= arches; i++) {
    const px = xMin + i * archSpan;
    mb.addBox(px, deckY * 0.5 - 5.0, zCenter, 5.4, deckY + 12.0, width + 1.4, C.stoneWarm);
    // Pointed river cutwaters at pier base
    mb.addBox(px, 1.0, zCenter, 6.8, 14.0, width + 2.8, C.stoneDark);
  }

  // Semicircular arch voussoirs & spandrel fill between consecutive piers
  for (let i = 0; i < arches; i++) {
    const ax = xMin + (i + 0.5) * archSpan;
    const r = archSpan * 0.5 - 2.3;
    const springY = deckY - r - 2.4;
    const segs = 10;
    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI;
      const a1 = ((s + 1) / segs) * Math.PI;
      const am = 0.5 * (a0 + a1);
      const vx = ax - Math.cos(am) * r;
      const vy = springY + Math.sin(am) * r;
      const fillH = Math.max(1.2, (deckY - 1.2) - vy);
      mb.addBox(vx, vy + fillH * 0.5, zCenter, (archSpan / segs) * 1.16, fillH, width - 0.6, C.stoneSand);
      // Highlighted stone arch ring rib on both outer faces
      mb.addTiltedBox(vx, vy, zCenter + halfWidth - 0.15, 2.2, 1.45, 0.65, C.ivory, 0, 0, am - Math.PI * 0.5);
      mb.addTiltedBox(vx, vy, zCenter - halfWidth + 0.15, 2.2, 1.45, 0.65, C.ivory, 0, 0, am - Math.PI * 0.5);
    }
  }

  // Grand Central Triumphal Arch Pavilion spanning the roadway at x = 20 with flanking hanging tapestries
  const midX = 20;
  for (const side of [-1, 1]) {
    const pz = zCenter + side * (halfWidth - 0.8);
    mb.addBox(midX, deckY + 6.2, pz, 4.2, 12.4, 2.6, C.stoneWarm);
    mb.addCylinder(midX, deckY + 12.4, pz, 1.4, 0.35, 3.2, 8, C.brass);
    // Vertical vermilion-and-gold triumphal banners draped down both outer arch piers
    mb.addBox(midX + 2.22, deckY + 7.4, pz, 0.14, 5.6, 1.45, C.vermilion);
    mb.addBox(midX + 2.28, deckY + 7.4, pz, 0.1, 5.2, 0.36, C.ochre);
    mb.addBox(midX - 2.22, deckY + 7.4, pz, 0.14, 5.6, 1.45, C.teal);
  }
  mb.addBox(midX, deckY + 12.2, zCenter, 4.6, 2.6, width + 1.0, C.stoneSand);
  mb.addBox(midX, deckY + 13.9, zCenter, 3.2, 1.6, width - 2.0, C.ivory);
  mb.addSphere(midX, deckY + 16.0, zCenter, 1.25, 6, 8, C.glowGold, 1.35);

  // Beacon pedestal tucked cleanly in an alcove balcony on the north parapet at midpoint
  mb.addBox(midX, deckY - 0.85, zCenter - halfWidth - 3.6, 8.2, 1.7, 7.2, C.stoneWarm);
  addBeaconPedestal(mb, midX, deckY, zCenter - halfWidth - 3.6);

  // Sculpted organic tapered rock crags & layered stone outcrops framing Azure Gorge & waterfall cliff
  const crags = [
    { x: 26, z: -48, r: 9.5, h: 25, col: [0.46, 0.43, 0.37] },
    { x: 14, z: -46, r: 8.2, h: 23, col: [0.5, 0.46, 0.39] },
    { x: 35, z: -42, r: 7.5, h: 20, col: [0.48, 0.44, 0.38] },
    { x: -16, z: -42, r: 8.5, h: 19, col: [0.47, 0.43, 0.37] },
    { x: -24, z: -34, r: 6.8, h: 15, col: [0.52, 0.47, 0.4] },
  ];
  for (const cr of crags) {
    mb.addCylinder(cr.x, -4.0, cr.z, cr.r, cr.r * 0.62, cr.h * 0.72, 7, cr.col);
    mb.addCone(cr.x, -4.0 + cr.h * 0.72, cr.z, cr.r * 0.62, cr.h * 0.28, 7, [0.36, 0.46, 0.28]);
  }
}

function buildSunDialSanctuary(mb) {
  const cx = 210, cz = -136;
  const rimY = 27.5;

  // Concentric stepped red-sandstone amphitheater surrounding the turquoise oasis
  for (let ring = 0; ring < 3; ring++) {
    const rOuter = 26.0 - ring * 4.5;
    const ry = rimY - ring * 2.2;
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      mb.addBox(cx + Math.cos(a) * rOuter, ry - 1.5, cz + Math.sin(a) * rOuter, 4.2, 3.4, 8.8, ring % 2 === 0 ? C.redRock : C.stoneSand, -a);
    }
  }

  // 12 towering standing monolith arches around the sanctuary rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const dist = 21.5;
    const mx = cx + Math.cos(a) * dist;
    const mz = cz + Math.sin(a) * dist;
    const my = terrainHeight(mx, mz);
    const h = i % 3 === 0 ? 13.5 : 9.2;
    mb.addBox(mx, my + h * 0.5 - 1.0, mz, 2.2, h, 3.2, C.redRock, -a);
    if (i % 2 === 0) {
      mb.addBox(mx, my + h - 0.8, mz, 2.8, 1.5, 4.4, C.stoneSand, -a);
      mb.addBox(mx, my + h + 0.4, mz, 0.9, 0.9, 0.9, C.glowWarm, -a, 1.15);
    }
  }

  // Monumental central tilted bronze-and-sandstone Solar Gnomon rising out of the oasis!
  mb.addCylinder(cx, -3.0, cz, 6.2, 5.2, 6.8, 10, C.stoneSand);
  mb.addTiltedBox(cx + 3.2, 17.5, cz - 2.0, 3.8, 34.0, 2.4, C.brass, -0.5, 0.24, -0.26);
  mb.addTiltedBox(cx + 3.2, 17.5, cz - 2.0, 1.1, 31.0, 2.7, C.glowGold, -0.5, 0.24, -0.26, 1.1);
  // Stone walkway connecting SW rim to the central gnomon
  mb.addBox(cx - 10.5, 1.8, cz + 10.5, 18.0, 2.2, 4.6, C.stoneSand, -Math.PI * 0.25);

  const lm = LANDMARKS.find((l) => l.id === 'sundial');
  const bx = lm.x + lm.beaconOffset[0], bz = lm.z + lm.beaconOffset[2];
  addBeaconPedestal(mb, bx, terrainHeight(bx, bz), bz);
}

function buildCelestialObservatory(mb) {
  const cx = -22, cz = -242;
  const y = terrainHeight(cx, cz);

  // Alpine stepped marble-and-slate foundation terraces
  mb.addCylinder(cx, y - 9.0, cz, 22.0, 19.5, 10.8, 16, C.slate);
  mb.addCylinder(cx, y + 1.8, cz, 16.5, 15.8, 2.8, 16, C.marble);
  // Classical marble colonnade pillars around the rotunda
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    mb.addCylinder(cx + Math.cos(a) * 14.2, y + 4.4, cz + Math.sin(a) * 14.2, 0.88, 0.78, 9.6, 8, C.marble);
  }
  // Rotunda drum
  mb.addCylinder(cx, y + 4.4, cz, 12.6, 12.2, 10.4, 16, C.marble);
  mb.addCylinder(cx, y + 14.5, cz, 13.4, 13.2, 1.4, 16, C.brass);

  // Iconic Cobalt-Blue Faceted Observatory Dome with golden meridian ribs
  mb.addDome(cx, y + 15.6, cz, 11.8, 7, 16, C.cobalt);
  mb.addTorusRing(cx, y + 15.8, cz, 11.95, 0.35, 24, 6, C.brass);
  // Brass astronomical telescope tube projecting boldly out toward the sunlit sky
  mb.addTiltedBox(cx + 4.5, y + 23.5, cz + 7.5, 3.0, 3.0, 14.5, C.brass, 0.45, -0.58);
  mb.addSphere(cx + 7.4, y + 27.6, cz + 13.0, 1.35, 6, 8, C.glowGold, 1.25);

  // Soaring central celestial spire piercing above the dome
  mb.addCylinder(cx, y + 26.8, cz, 1.4, 0.25, 16.5, 8, C.brass);
  mb.addSphere(cx, y + 43.8, cz, 1.5, 7, 10, C.glowGold, 1.75);

  const lm = LANDMARKS.find((l) => l.id === 'observatory');
  const bx = lm.x + lm.beaconOffset[0], bz = lm.z + lm.beaconOffset[2];
  addBeaconPedestal(mb, bx, terrainHeight(bx, bz), bz);
}

function buildCausewayAndSeaArch(mb) {
  // Southern Coastal Stone Causeway parapets & warm milepost lanterns (x = 18..74, z = 93)
  const cy = 3.25;
  for (const side of [-1, 1]) {
    const z = 93 + side * 4.4;
    mb.addBox(46, cy + 0.55, z, 56, 1.15, 0.85, C.stoneWarm);
    for (let x = 22; x <= 70; x += 16) {
      mb.addBox(x, cy + 1.35, z, 1.2, 0.9, 1.1, C.stoneDark);
      mb.addBox(x, cy + 2.05, z, 0.65, 0.72, 0.65, C.glowWarm, 0, 1.15);
    }
  }

  // Seagull Isle scenic natural stone sea-arch & cairn (x = 65, z = 216)
  const ix = 65, iz = 216, iy = terrainHeight(ix, iz);
  mb.addBox(ix - 5.5, iy + 3.2, iz, 3.2, 8.8, 3.4, C.stoneWarm, 0.2);
  mb.addBox(ix + 5.5, iy + 3.2, iz, 3.2, 8.8, 3.4, C.stoneWarm, -0.2);
  mb.addBox(ix, iy + 7.6, iz, 14.5, 2.4, 3.6, C.stoneSand);
}

// Build animated rotating landmark parts (Windmill sails, Observatory armillary rings, Lighthouse Fresnel beam).
function buildAnimatedParts() {
  const parts = [];

  // 1. Primary Windmill Citadel 4-blade timber & canvas sails
  const mainMill = new MeshBuilder();
  mainMill.addCylinder(0, -0.8, 0, 1.25, 1.0, 2.4, 8, C.brass);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    mainMill.addTiltedBox(dx * 8.2, dy * 8.2, 0.55, 15.8, 0.55, 0.45, C.wood, 0, 0, a);
    // Cream billowing canvas sail panel offset slightly along blade
    const px = -Math.sin(a) * 1.35, py = Math.cos(a) * 1.35;
    mainMill.addTiltedBox(dx * 9.0 + px, dy * 9.0 + py, 0.65, 12.2, 2.75, 0.14, C.canvas, 0, 0, a);
    // Crimson tip stripe for strong silhouette contrast at distance
    mainMill.addTiltedBox(dx * 14.4 + px, dy * 14.4 + py, 0.68, 2.2, 2.78, 0.16, C.vermilion, 0, 0, a);
  }
  const wmY = terrainHeight(-186, -32);
  parts.push({
    kind: 'windmill',
    pos: [-186 + 5.6, wmY + 23.4, -32 + 2.8],
    yaw: Math.PI * 0.36,
    speed: 0.48,
    mesh: mainMill.build(),
  });

  // 2. Secondary Windmill sails
  const subMill = new MeshBuilder();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const dx = Math.cos(a), dy = Math.sin(a);
    subMill.addTiltedBox(dx * 5.6, dy * 5.6, 0.45, 10.8, 0.42, 0.35, C.wood, 0, 0, a);
    const px = -Math.sin(a) * 1.0, py = Math.cos(a) * 1.0;
    subMill.addTiltedBox(dx * 6.2 + px, dy * 6.2 + py, 0.52, 8.2, 2.0, 0.12, C.canvas, 0, 0, a);
  }
  const smY = terrainHeight(-201.5, -18.0);
  parts.push({
    kind: 'windmill',
    pos: [-201.5 + 4.3, smY + 11.4, -18.0 + 2.2],
    yaw: Math.PI * 0.36,
    speed: -0.62,
    mesh: subMill.build(),
  });

  // 3. Celestial Observatory Giant Rotating Armillary Rings
  const ringA = new MeshBuilder();
  ringA.addTorusRing(0, 0, 0, 17.5, 0.62, 32, 8, C.brass, 0.42, 0.25, 0.35);
  ringA.addTorusRing(0, 0, 0, 14.2, 0.45, 28, 7, C.glowGold, -0.55, 0.62, 0.65);
  const obsY = terrainHeight(-22, -242);
  parts.push({
    kind: 'armillary',
    pos: [-22, obsY + 28.5, -242],
    yaw: 0,
    speed: 0.28,
    mesh: ringA.build(),
  });

  return parts;
}

export function buildAllLandmarks() {
  const mb = new MeshBuilder();
  const chimneys = buildLanternHarbor(mb);
  buildSolsticeLighthouse(mb);
  buildWindmillCitadel(mb);
  buildSunArchViaduct(mb);
  buildSunDialSanctuary(mb);
  buildCelestialObservatory(mb);
  buildCausewayAndSeaArch(mb);

  const beacons = LANDMARKS.filter((l) => l.beacon).map((lm) => {
    const x = lm.x + lm.beaconOffset[0];
    const z = lm.z + lm.beaconOffset[2];
    const y = lm.id === 'viaduct' ? VIADUCT.deckY : terrainHeight(x, z);
    return {
      id: lm.id,
      name: lm.name,
      region: lm.region,
      x,
      y: y + 2.4,
      z,
      lit: false,
      litAnim: 0,
    };
  });

  const lhY = terrainHeight(154, 42);
  return {
    staticMesh: mb.build(),
    animatedParts: buildAnimatedParts(),
    beacons,
    chimneys,
    lighthouseLens: [154, lhY + 36.6, 42],
  };
}
