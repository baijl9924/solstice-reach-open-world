// Procedural 3D mesh builder with flat/smooth shading, vertex colors, emissive channels, and architectural primitives.

import { vec3Cross, vec3Norm } from './math.js';

// Vertex layout (10 floats): x, y, z, nx, ny, nz, r, g, b, emissive
export class MeshBuilder {
  constructor() {
    this.verts = [];
    this.indices = [];
  }

  get vertexCount() {
    return this.verts.length / 10;
  }

  pushVertex(x, y, z, nx, ny, nz, color, emissive = 0) {
    const idx = this.verts.length / 10;
    this.verts.push(x, y, z, nx, ny, nz, color[0], color[1], color[2], emissive);
    return idx;
  }

  addTri(a, b, c, color, emissive = 0) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = vec3Norm(...vec3Cross(ab, ac));
    const i0 = this.pushVertex(a[0], a[1], a[2], n[0], n[1], n[2], color, emissive);
    const i1 = this.pushVertex(b[0], b[1], b[2], n[0], n[1], n[2], color, emissive);
    const i2 = this.pushVertex(c[0], c[1], c[2], n[0], n[1], n[2], color, emissive);
    this.indices.push(i0, i1, i2);
  }

  addQuad(a, b, c, d, color, emissive = 0) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = vec3Norm(...vec3Cross(ab, ac));
    const i0 = this.pushVertex(a[0], a[1], a[2], n[0], n[1], n[2], color, emissive);
    const i1 = this.pushVertex(b[0], b[1], b[2], n[0], n[1], n[2], color, emissive);
    const i2 = this.pushVertex(c[0], c[1], c[2], n[0], n[1], n[2], color, emissive);
    const i3 = this.pushVertex(d[0], d[1], d[2], n[0], n[1], n[2], color, emissive);
    this.indices.push(i0, i1, i2, i0, i2, i3);
  }

  addBox(cx, cy, cz, sx, sy, sz, color, yaw = 0, emissive = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [
      cx + lx * c + lz * s,
      cy + ly,
      cz - lx * s + lz * c,
    ];
    const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz);
    const p110 = pt(hx, hy, -hz),   p010 = pt(-hx, hy, -hz);
    const p001 = pt(-hx, -hy, hz),  p101 = pt(hx, -hy, hz);
    const p111 = pt(hx, hy, hz),    p011 = pt(-hx, hy, hz);
    this.addQuad(p001, p101, p111, p011, color, emissive);
    this.addQuad(p100, p000, p010, p110, color, emissive);
    this.addQuad(p101, p100, p110, p111, color, emissive);
    this.addQuad(p000, p001, p011, p010, color, emissive);
    this.addQuad(p011, p111, p110, p010, color, emissive);
    this.addQuad(p000, p100, p101, p001, color, emissive);
  }

  addTiltedBox(cx, cy, cz, sx, sy, sz, color, yaw = 0, pitch = 0, roll = 0, emissive = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const pt = (lx, ly, lz) => {
      const rx = lx * cr - ly * sr;
      const ry0 = lx * sr + ly * cr;
      const ry = ry0 * cp - lz * sp;
      const rz0 = ry0 * sp + lz * cp;
      return [
        cx + rx * cyw + rz0 * syw,
        cy + ry,
        cz - rx * syw + rz0 * cyw,
      ];
    };
    const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz);
    const p110 = pt(hx, hy, -hz),   p010 = pt(-hx, hy, -hz);
    const p001 = pt(-hx, -hy, hz),  p101 = pt(hx, -hy, hz);
    const p111 = pt(hx, hy, hz),    p011 = pt(-hx, hy, hz);
    this.addQuad(p001, p101, p111, p011, color, emissive);
    this.addQuad(p100, p000, p010, p110, color, emissive);
    this.addQuad(p101, p100, p110, p111, color, emissive);
    this.addQuad(p000, p001, p011, p010, color, emissive);
    this.addQuad(p011, p111, p110, p010, color, emissive);
    this.addQuad(p000, p100, p101, p001, color, emissive);
  }

  addCylinder(cx, y0, cz, rBottom, rTop, height, segs, color, emissive = 0, capTop = true, capBottom = false) {
    const y1 = y0 + height;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b0 = [cx + c0 * rBottom, y0, cz + s0 * rBottom];
      const b1 = [cx + c1 * rBottom, y0, cz + s1 * rBottom];
      const t0 = [cx + c0 * rTop, y1, cz + s0 * rTop];
      const t1 = [cx + c1 * rTop, y1, cz + s1 * rTop];
      this.addQuad(b0, t0, t1, b1, color, emissive);
      if (capTop && rTop > 0.001) {
        this.addTri([cx, y1, cz], t1, t0, color, emissive);
      }
      if (capBottom && rBottom > 0.001) {
        this.addTri([cx, y0, cz], b0, b1, color, emissive);
      }
    }
  }

  addCone(cx, y0, cz, radius, height, segs, color, emissive = 0) {
    const apex = [cx, y0 + height, cz];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * radius, y0, cz + Math.sin(a0) * radius];
      const p1 = [cx + Math.cos(a1) * radius, y0, cz + Math.sin(a1) * radius];
      this.addTri(p0, apex, p1, color, emissive);
    }
  }

  addDome(cx, y0, cz, radius, rings, segs, color, emissive = 0) {
    for (let r = 0; r < rings; r++) {
      const phi0 = (r / rings) * (Math.PI * 0.5);
      const phi1 = ((r + 1) / rings) * (Math.PI * 0.5);
      const yA = y0 + Math.sin(phi0) * radius;
      const yB = y0 + Math.sin(phi1) * radius;
      const rA = Math.cos(phi0) * radius;
      const rB = Math.cos(phi1) * radius;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p00 = [cx + Math.cos(a0) * rA, yA, cz + Math.sin(a0) * rA];
        const p10 = [cx + Math.cos(a1) * rA, yA, cz + Math.sin(a1) * rA];
        const p01 = [cx + Math.cos(a0) * rB, yB, cz + Math.sin(a0) * rB];
        const p11 = [cx + Math.cos(a1) * rB, yB, cz + Math.sin(a1) * rB];
        if (r === rings - 1) {
          this.addTri(p00, p01, p10, color, emissive);
        } else {
          this.addQuad(p00, p01, p11, p10, color, emissive);
        }
      }
    }
  }

  addSphere(cx, cy, cz, radius, rings, segs, color, emissive = 0) {
    for (let r = 0; r < rings; r++) {
      const phi0 = -Math.PI * 0.5 + (r / rings) * Math.PI;
      const phi1 = -Math.PI * 0.5 + ((r + 1) / rings) * Math.PI;
      const yA = cy + Math.sin(phi0) * radius;
      const yB = cy + Math.sin(phi1) * radius;
      const rA = Math.cos(phi0) * radius;
      const rB = Math.cos(phi1) * radius;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p00 = [cx + Math.cos(a0) * rA, yA, cz + Math.sin(a0) * rA];
        const p10 = [cx + Math.cos(a1) * rA, yA, cz + Math.sin(a1) * rA];
        const p01 = [cx + Math.cos(a0) * rB, yB, cz + Math.sin(a0) * rB];
        const p11 = [cx + Math.cos(a1) * rB, yB, cz + Math.sin(a1) * rB];
        this.addQuad(p00, p01, p11, p10, color, emissive);
      }
    }
  }

  addTorusRing(cx, cy, cz, majorR, minorR, segs, tubeSegs, color, tiltX = 0, tiltZ = 0, emissive = 0) {
    const cxT = Math.cos(tiltX), sxT = Math.sin(tiltX);
    const czT = Math.cos(tiltZ), szT = Math.sin(tiltZ);
    const pt = (u, v) => {
      const cu = Math.cos(u), su = Math.sin(u);
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = majorR + minorR * cv;
      const lx = r * cu;
      const ly = minorR * sv;
      const lz = r * su;
      // Rotate around X then Z
      const y1 = ly * cxT - lz * sxT;
      const z1 = ly * sxT + lz * cxT;
      const x2 = lx * czT - y1 * szT;
      const y2 = lx * szT + y1 * czT;
      return [cx + x2, cy + y2, cz + z1];
    };
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * Math.PI * 2;
      const u1 = ((i + 1) / segs) * Math.PI * 2;
      for (let j = 0; j < tubeSegs; j++) {
        const v0 = (j / tubeSegs) * Math.PI * 2;
        const v1 = ((j + 1) / tubeSegs) * Math.PI * 2;
        this.addQuad(pt(u0, v0), pt(u0, v1), pt(u1, v1), pt(u1, v0), color, emissive);
      }
    }
  }

  addPitchedHouse(cx, baseY, cz, w, h, d, yaw, wallColor, roofColor, trimColor, windowEmissive = 0.85, shutterColor = [0.17, 0.48, 0.52]) {
    // Main stucco walls & dressed stone foundation plinth
    this.addBox(cx, baseY + h * 0.5, cz, w, h, d, wallColor, yaw);
    this.addBox(cx, baseY + 0.5, cz, w + 0.45, 1.0, d + 0.45, trimColor, yaw);

    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [cx + lx * c + lz * s, baseY + ly, cz - lx * s + lz * c];
    const woodDark = [0.32, 0.2, 0.13];
    const woodTrim = [0.46, 0.3, 0.19];

    // Timber corner beams & mid-wall stringcourse trim
    for (const sx of [-w * 0.49, w * 0.49]) {
      for (const sz of [-d * 0.49, d * 0.49]) {
        const cp = pt(sx, h * 0.5, sz);
        this.addBox(cp[0], cp[1], cp[2], 0.28, h, 0.28, woodTrim, yaw);
      }
    }

    // Pitched roof with overhanging eaves and ridge beam
    const rw = w * 0.59, rd = d * 0.58, rh = Math.max(2.3, w * 0.38);
    const fL = pt(-rw, h - 0.18, rd), fR = pt(rw, h - 0.18, rd), fT = pt(0, h + rh, rd);
    const bL = pt(-rw, h - 0.18, -rd), bR = pt(rw, h - 0.18, -rd), bT = pt(0, h + rh, -rd);
    this.addQuad(fL, fT, bT, bL, roofColor);
    this.addQuad(fR, bR, bT, fT, roofColor);
    this.addTri(fL, fR, fT, wallColor);
    this.addTri(bR, bL, bT, wallColor);
    const ridgeP = pt(0, h + rh + 0.08, 0);
    this.addBox(ridgeP[0], ridgeP[1], ridgeP[2], 0.32, 0.26, d * 1.18, woodDark, yaw);

    // Framed glowing windows with painted wooden shutters & sills on front, back, and gable sides
    const winCol = [1.0, 0.84, 0.48];
    const addWindow = (lx, ly, lz, wYaw) => {
      const wp = pt(lx, ly, lz);
      this.addBox(wp[0], wp[1], wp[2], 1.24, 1.44, 0.18, woodDark, wYaw);
      this.addBox(wp[0], wp[1], wp[2], 0.98, 1.18, 0.22, winCol, wYaw, windowEmissive);
      // Cross muntin bars
      this.addBox(wp[0], wp[1], wp[2], 1.02, 0.08, 0.25, woodDark, wYaw);
      this.addBox(wp[0], wp[1], wp[2], 0.08, 1.22, 0.25, woodDark, wYaw);
      // Stone sill + painted side shutters
      const wc = Math.cos(wYaw), ws = Math.sin(wYaw);
      this.addBox(wp[0], wp[1] - 0.78, wp[2], 1.56, 0.18, 0.32, trimColor, wYaw);
      this.addBox(wp[0] - 0.86 * wc, wp[1], wp[2] + 0.86 * ws, 0.44, 1.4, 0.16, shutterColor, wYaw);
      this.addBox(wp[0] + 0.86 * wc, wp[1], wp[2] - 0.86 * ws, 0.44, 1.4, 0.16, shutterColor, wYaw);
    };

    const zFront = d * 0.505;
    addWindow(-w * 0.27, h * 0.58, zFront, yaw);
    addWindow(w * 0.27, h * 0.58, zFront, yaw);
    addWindow(0, h * 0.58, -zFront, yaw);
    addWindow(w * 0.505, h * 0.56, 0, yaw + Math.PI * 0.5);
    addWindow(-w * 0.505, h * 0.56, 0, yaw + Math.PI * 0.5);

    // Framed timber front door with stone doorstep & warm wall lantern sconce
    const doorP = pt(0, 1.5, zFront + 0.03);
    this.addBox(doorP[0], doorP[1], doorP[2], 1.66, 2.66, 0.18, trimColor, yaw);
    this.addBox(doorP[0], doorP[1] - 0.06, doorP[2], 1.34, 2.42, 0.24, woodDark, yaw);
    const stepP = pt(0, 0.22, zFront + 0.36);
    this.addBox(stepP[0], stepP[1], stepP[2], 2.0, 0.44, 0.75, trimColor, yaw);
    const sconceP = pt(0.95, 2.45, zFront + 0.22);
    this.addBox(sconceP[0], sconceP[1], sconceP[2], 0.28, 0.38, 0.28, [1.0, 0.86, 0.45], yaw, 1.45);
  }

  build() {
    return {
      vertices: new Float32Array(this.verts),
      indices: new Uint32Array(this.indices),
    };
  }
}
