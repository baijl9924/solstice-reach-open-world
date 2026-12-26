// WebGL2 open-world renderer: 2048px PCF directional shadows, sky dome, splatted terrain,
// animated landmarks, instanced foliage, characters, vehicles, sparkling water, beacons, and particles.

import { SKY_PRESETS, WORLD } from './config.js';
import {
  clamp,
  lerp,
  lerpVec3,
  mat4Identity,
  mat4LookAt,
  mat4Multiply,
  mat4Ortho,
  mat4Perspective,
  mat4TRS,
  smoothstep,
  vec3Norm,
} from './math.js';
import {
  buildBuoyGateMesh,
  buildPrismBridgeSolidMesh,
  buildSkyArcFx,
  buildThermalRingFx,
} from './transformation.js';
import { sampleWildlifePose } from './wildlife.js';
import {
  FX_FRAG,
  FX_VERT,
  INST_VERT,
  MESH_FRAG,
  MESH_VERT,
  SHADOW_FRAG,
  SHADOW_INST_VERT,
  SHADOW_VERT,
  SKY_FRAG,
  SKY_VERT,
  TERRAIN_FRAG,
  TERRAIN_VERT,
  WATER_FRAG,
  WATER_VERT,
} from './shaders.js';
import { surfaceHeightAt } from './terrain.js';

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Program link failed: ${gl.getProgramInfoLog(prog)}`);
  }
  const u = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    u[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, u };
}

function invertMat4(m) {
  const out = new Float32Array(16);
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return mat4Identity();
  det = 1 / det;
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

export function sampleAtmosphere(timeOfDay, awakening = 0) {
  const t = ((timeOfDay % 1) + 1) % 1;
  const presets = SKY_PRESETS;
  let a = presets[presets.length - 1];
  let b = presets[0];
  let span = (1 - a.t) + b.t;
  let local = t >= a.t ? (t - a.t) / span : (t + (1 - a.t)) / span;
  for (let i = 0; i < presets.length - 1; i++) {
    if (t >= presets[i].t && t <= presets[i + 1].t) {
      a = presets[i];
      b = presets[i + 1];
      local = (t - a.t) / Math.max(1e-4, b.t - a.t);
      break;
    }
  }
  const sunDir = vec3Norm(...lerpVec3(a.sunDir, b.sunDir, local));
  const baseAurora = lerp(a.aurora || 0, b.aurora || 0, local);
  return {
    label: local < 0.5 ? a.label : b.label,
    sunDir,
    sunColor: lerpVec3(a.sunColor, b.sunColor, local),
    skyZenith: lerpVec3(a.skyZenith, b.skyZenith, local),
    skyHorizon: lerpVec3(a.skyHorizon, b.skyHorizon, local),
    fogColor: lerpVec3(a.fogColor, b.fogColor, local),
    ambientSky: lerpVec3(a.ambientSky, b.ambientSky, local),
    ambientGround: lerpVec3(a.ambientGround, b.ambientGround, local),
    lanternGlow: lerp(a.lanternGlow, b.lanternGlow, local),
    aurora: clamp(baseAurora + awakening * (baseAurora > 0.1 ? 0.35 : 0.1), 0, 1.1),
  };
}

function buildFxPrimitives() {
  // 1. Vertical glowing translucent skyward beacon shaft (unit height 1, radius 1)
  const beamVerts = [];
  const beamIdx = [];
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    beamVerts.push(c * 1.1, 0, s * 1.1, 1, 0.88, 0.45, 0.62);
    beamVerts.push(c * 0.35, 1, s * 0.35, 1, 0.96, 0.72, 0.0);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    beamIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }

  // 2. Floating 3D golden route chevron pointing along +Z
  const chevVerts = new Float32Array([
    0, 0.28, 1.55, 1.0, 0.92, 0.48, 0.92,
    -1.25, 0.05, -0.55, 1.0, 0.68, 0.22, 0.82,
    0, 0.05, 0.25, 1.0, 0.84, 0.38, 0.88,
    1.25, 0.05, -0.55, 1.0, 0.68, 0.22, 0.82,
    0, -0.25, 1.55, 1.0, 0.75, 0.28, 0.75,
  ]);
  const chevIdx = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    4, 2, 1, 4, 3, 2,
  ]);

  // 3. Glowing Sun-Relic Octahedron Crystal
  const relVerts = new Float32Array([
    0, 1.15, 0, 0.85, 1.0, 1.0, 0.95,
    0.72, 0, 0, 0.35, 0.95, 0.92, 0.92,
    0, 0, 0.72, 1.0, 0.92, 0.56, 0.95,
    -0.72, 0, 0, 0.35, 0.95, 0.92, 0.92,
    0, 0, -0.72, 1.0, 0.92, 0.56, 0.95,
    0, -1.15, 0, 0.25, 0.78, 0.9, 0.88,
  ]);
  const relIdx = new Uint16Array([
    0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1,
    5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4,
  ]);

  // 4. Soft faceted cloud puff for dynamic dust, splashes, and beacon embers
  const pVerts = [];
  const pIdx = [];
  const rings = 4, segsP = 7;
  for (let r = 0; r <= rings; r++) {
    const phi = -Math.PI * 0.5 + (r / rings) * Math.PI;
    const y = Math.sin(phi) * 0.55;
    const rad = Math.cos(phi) * 0.55;
    for (let s = 0; s <= segsP; s++) {
      const th = (s / segsP) * Math.PI * 2;
      pVerts.push(Math.cos(th) * rad, y, Math.sin(th) * rad, 1, 1, 1, 0.78);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segsP; s++) {
      const a = r * (segsP + 1) + s;
      const b = a + 1;
      const c = a + segsP + 1;
      const d = c + 1;
      pIdx.push(a, c, b, b, c, d);
    }
  }

  // 5. Soft tapered volumetric twin Fresnel lighthouse light cones (outer halo + warm inner core)
  const coneVerts = [];
  const coneIdx = [];
  const addVolCone = (dirSign, len, rStart, rEnd, colNear, colFar, aNear) => {
    const segsC = 14;
    const baseV = coneVerts.length / 7;
    for (let i = 0; i <= segsC; i++) {
      const a = (i / segsC) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x0 = dirSign * 2.6;
      const x1 = dirSign * (2.6 + len * 0.42);
      const x2 = dirSign * (2.6 + len);
      const rMid = lerp(rStart, rEnd, 0.42);
      coneVerts.push(x0, ca * rStart, sa * rStart, colNear[0], colNear[1], colNear[2], aNear);
      coneVerts.push(x1, ca * rMid, sa * rMid, colFar[0], colFar[1], colFar[2], aNear * 0.34);
      coneVerts.push(x2, ca * rEnd, sa * rEnd, colFar[0], colFar[1], colFar[2], 0.0);
    }
    for (let i = 0; i < segsC; i++) {
      const k = baseV + i * 3;
      coneIdx.push(k, k + 1, k + 3, k + 3, k + 1, k + 4);
      coneIdx.push(k + 1, k + 2, k + 4, k + 4, k + 2, k + 5);
    }
  };
  for (const s of [1, -1]) {
    addVolCone(s, 46, 1.5, 7.6, [1.0, 0.9, 0.56], [1.0, 0.8, 0.42], 0.24);
    addVolCone(s, 30, 0.75, 3.0, [1.0, 0.97, 0.78], [1.0, 0.9, 0.55], 0.34);
  }

  // 6. Tapered translucent white foaming V-wake ribbons trailing aft (-Z) behind the Tide Skiff
  const wakeVerts = [];
  const wakeIdx = [];
  const addWakeRibbon = (sideSign, zStart, len, xStart, xEnd, halfW0, halfW1, alpha0) => {
    const steps = 10;
    const baseV = wakeVerts.length / 7;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const z = zStart - t * len;
      const cx = sideSign * lerp(xStart, xEnd, Math.pow(t, 0.88));
      const hw = lerp(halfW0, halfW1, t);
      const fade = Math.pow(1 - t, 1.35) * alpha0;
      const y = 0.16;
      wakeVerts.push(cx - hw, y, z, 0.94, 0.98, 1.0, 0.0);
      wakeVerts.push(cx, y + 0.04, z, 0.98, 0.99, 1.0, fade);
      wakeVerts.push(cx + hw, y, z, 0.94, 0.98, 1.0, 0.0);
    }
    for (let i = 0; i < steps; i++) {
      const k = baseV + i * 3;
      wakeIdx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
      wakeIdx.push(k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  };
  addWakeRibbon(-1, 1.6, 26, 0.9, 5.4, 0.35, 1.35, 0.82);
  addWakeRibbon(1, 1.6, 26, 0.9, 5.8, 0.35, 1.35, 0.82);
  addWakeRibbon(0, -2.2, 20, 0.0, 0.0, 0.72, 2.2, 0.55); // Central stern foam wash
  addWakeRibbon(1, 0.8, 18, 2.9, 5.2, 0.22, 0.8, 0.65);   // Outrigger pontoon wake

  // 7. Cascading foaming Azure Gorge waterfall curtain + frothy plunge-pool foam ring
  const wfVerts = [];
  const wfIdx = [];
  const wfSteps = 10;
  for (let i = 0; i <= wfSteps; i++) {
    const t = i / wfSteps;
    const y = lerp(21.4, -0.4, t);
    const zCurve = Math.sin(t * Math.PI * 0.5) * 4.8;
    const w = lerp(3.4, 5.8, t);
    const foamMix = smoothstep(0.6, 1.0, t) * 0.5 + (i % 2 === 0 ? 0.25 : 0.0);
    const r = lerp(0.54, 0.97, foamMix);
    const g = lerp(0.92, 0.99, foamMix);
    const b = lerp(0.96, 1.0, foamMix);
    const a = lerp(0.74, 0.92, t);
    wfVerts.push(-w, y, zCurve, r, g, b, 0.15);
    wfVerts.push(-w * 0.45, y, zCurve + 0.35, r, g, b, a);
    wfVerts.push(w * 0.45, y, zCurve + 0.35, 0.96, 0.99, 1.0, a);
    wfVerts.push(w, y, zCurve, r, g, b, 0.15);
  }
  for (let i = 0; i < wfSteps; i++) {
    const k = i * 4;
    for (let c = 0; c < 3; c++) {
      wfIdx.push(k + c, k + c + 4, k + c + 1, k + c + 1, k + c + 4, k + c + 5);
    }
  }
  // Frothy circular splash pool foam ring at waterfall base
  const splashBase = wfVerts.length / 7;
  const sSegs = 14;
  for (let i = 0; i <= sSegs; i++) {
    const a = (i / sSegs) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    wfVerts.push(ca * 2.2, 0.24, 5.2 + sa * 2.0, 0.96, 0.99, 1.0, 0.85);
    wfVerts.push(ca * 7.8, 0.18, 5.2 + sa * 6.5, 0.88, 0.97, 1.0, 0.0);
  }
  for (let i = 0; i < sSegs; i++) {
    const k = splashBase + i * 2;
    wfIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }

  // 8. Twin silky glowing wingtip vapor contrail ribbons streaming aft (-Z) from Wind-Glider tips!
  const wtVerts = [];
  const wtIdx = [];
  for (const side of [-1, 1]) {
    const baseV = wtVerts.length / 7;
    const stepsW = 10;
    for (let i = 0; i <= stepsW; i++) {
      const t = i / stepsW;
      const z = -0.35 - t * 14.5;
      const x = side * (3.05 + t * 0.45);
      const y = 2.95 + Math.sin(t * Math.PI) * 0.35 - t * 0.6;
      const hw = lerp(0.16, 0.58, t);
      const a = Math.pow(1 - t, 1.25) * 0.85;
      wtVerts.push(x - hw, y, z, 1.0, 0.94, 0.7, 0.0);
      wtVerts.push(x, y + 0.03, z, 1.0, 0.98, 0.85, a);
      wtVerts.push(x + hw, y, z, 0.55, 0.96, 1.0, 0.0);
    }
    for (let i = 0; i < stepsW; i++) {
      const k = baseV + i * 3;
      wtIdx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
      wtIdx.push(k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }

  return {
    beam: { vertices: new Float32Array(beamVerts), indices: new Uint16Array(beamIdx) },
    chevron: { vertices: chevVerts, indices: chevIdx },
    relic: { vertices: relVerts, indices: relIdx },
    particle: { vertices: new Float32Array(pVerts), indices: new Uint16Array(pIdx) },
    fresnelCone: { vertices: new Float32Array(coneVerts), indices: new Uint16Array(coneIdx) },
    skiffWake: { vertices: new Float32Array(wakeVerts), indices: new Uint16Array(wakeIdx) },
    waterfall: { vertices: new Float32Array(wfVerts), indices: new Uint16Array(wfIdx) },
    thermalRing: buildThermalRingFx(),
    wingTrail: { vertices: new Float32Array(wtVerts), indices: new Uint16Array(wtIdx) },
  };
}

export class WorldRenderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is required to play Solstice Reach.');
    this.gl = gl;

    this.progs = {
      sky: createProgram(gl, SKY_VERT, SKY_FRAG),
      shadow: createProgram(gl, SHADOW_VERT, SHADOW_FRAG),
      shadowInst: createProgram(gl, SHADOW_INST_VERT, SHADOW_FRAG),
      terrain: createProgram(gl, TERRAIN_VERT, TERRAIN_FRAG),
      mesh: createProgram(gl, MESH_VERT, MESH_FRAG),
      inst: createProgram(gl, INST_VERT, MESH_FRAG),
      water: createProgram(gl, WATER_VERT, WATER_FRAG),
      fx: createProgram(gl, FX_VERT, FX_FRAG),
    };

    // 2048x2048 directional shadow map framebuffer
    this.shadowSize = 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.skyVao = gl.createVertexArray();
    this.terrainVao = this.uploadTerrain(assets.terrain);
    this.waterVao = this.uploadWater(assets.water);
    this.landmarkVao = this.uploadMesh(assets.landmarks.staticMesh);
    this.animParts = assets.landmarks.animatedParts.map((p) => ({
      ...p,
      gpu: this.uploadMesh(p.mesh),
    }));
    this.foliageSets = assets.foliage.sets.map((s) => ({
      name: s.name,
      sway: s.sway,
      gpu: this.uploadInstancedMesh(s.mesh, s.instances),
    }));
    this.birdVao = this.uploadMesh(assets.foliage.birdMesh);
    this.birds = assets.foliage.birds;

    this.travelerGpu = {
      body: this.uploadMesh(assets.traveler.body),
      leg: this.uploadMesh(assets.traveler.leg),
      arm: this.uploadMesh(assets.traveler.arm),
      glider: this.uploadMesh(assets.traveler.glider),
    };
    this.roverGpu = {
      chassis: this.uploadMesh(assets.rover.chassis),
      wheel: this.uploadMesh(assets.rover.wheel),
    };
    this.skiffGpu = this.uploadMesh(assets.skiff);

    this.chimneys = assets.landmarks.chimneys || [];
    this.lighthouseLens = assets.landmarks.lighthouseLens || [154, 60.6, 42];
    this.smokeTimer = 0;

    // Dynamic world transformation & living wildlife GPU meshes
    this.prismBridgeGpus = new Map();
    for (const br of assets.prismBridges || []) {
      const yaw = Math.atan2(br.x1 - br.x0, br.z1 - br.z0);
      this.prismBridgeGpus.set(br.id, {
        gpu: this.uploadMesh(buildPrismBridgeSolidMesh(br)),
        x0: br.x0,
        z0: br.z0,
        yaw,
      });
    }
    this.buoyGateGpu = this.uploadMesh(buildBuoyGateMesh());
    this.wildlife = assets.wildlife || null;
    this.mantaGpu = this.wildlife ? this.uploadMesh(this.wildlife.mantaMesh) : null;
    this.dolphinGpu = this.wildlife ? this.uploadMesh(this.wildlife.dolphinMesh) : null;
    this.skyArcCacheKey = '';
    this.skyArcGpus = [];

    const fxPrim = buildFxPrimitives();
    this.fxGpu = {
      beam: this.uploadFx(fxPrim.beam),
      chevron: this.uploadFx(fxPrim.chevron),
      relic: this.uploadFx(fxPrim.relic),
      particle: this.uploadFx(fxPrim.particle),
      fresnelCone: this.uploadFx(fxPrim.fresnelCone),
      skiffWake: this.uploadFx(fxPrim.skiffWake),
      waterfall: this.uploadFx(fxPrim.waterfall),
      thermalRing: this.uploadFx(fxPrim.thermalRing),
      wingTrail: this.uploadFx(fxPrim.wingTrail),
    };

    // Camera state
    this.camera = {
      yaw: 0.56,
      pitch: 0.22,
      distance: 13.5,
      pos: [-148, 25, 182],
      target: [-136, 21, 168],
      override: null, // Optional cinematic framing for showcase scenes
    };
    this.particles = [];
  }

  uploadTerrain(geom) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length, type: gl.UNSIGNED_INT };
  }

  uploadWater(geom) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length, type: gl.UNSIGNED_INT };
  }

  uploadMesh(geom) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length, type: gl.UNSIGNED_INT };
  }

  uploadInstancedMesh(geom, instanceData) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);

    const instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, instanceData, gl.STATIC_DRAW);
    const iStride = 8 * 4;
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, iStride, 0); gl.vertexAttribDivisor(4, 1);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, iStride, 16); gl.vertexAttribDivisor(5, 1);
    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length, instances: instanceData.length / 8, type: gl.UNSIGNED_INT };
  }

  uploadFx(geom) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, geom.vertices, gl.STATIC_DRAW);
    const stride = 7 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 12);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length, type: gl.UNSIGNED_SHORT };
  }

  emitParticle(x, y, z, vx, vy, vz, color, size = 0.6, life = 0.7, buoyant = false) {
    if (this.particles.length >= 340) this.particles.shift();
    this.particles.push({ x, y, z, vx, vy, vz, color, size, life, maxLife: life, buoyant });
  }

  updateParticles(dt) {
    // Gentle ambient chimney smoke puffs over Lantern Harbor cottages & Azure Gorge waterfall mist
    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.24) {
      this.smokeTimer = 0;
      for (let i = 0; i < this.chimneys.length; i++) {
        if (Math.random() < 0.35) {
          const ch = this.chimneys[i];
          this.emitParticle(ch[0], ch[1], ch[2], 0.35 + Math.random() * 0.3, 2.3 + Math.random() * 0.7, -0.25, [0.95, 0.94, 0.9], 0.55, 2.6, true);
        }
      }
      // Waterfall splash mist cloud rising from the Azure Gorge plunge pool
      this.emitParticle(20.5 + (Math.random() - 0.5) * 6.5, 1.2, -37.5 + (Math.random() - 0.5) * 4.5, (Math.random() - 0.5) * 1.4, 3.2 + Math.random() * 1.6, 1.2, [0.92, 0.98, 1.0], 1.65, 2.0, true);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= (p.buoyant ? -0.45 : 4.2) * dt;
      p.vx *= 0.97;
      p.vz *= 0.97;
    }
  }

  updateCamera(actors, dt, mouseDelta) {
    const cam = this.camera;
    if (cam.override) {
      cam.pos = cam.override.pos;
      cam.target = cam.override.target;
      cam.yaw = Math.atan2(cam.target[0] - cam.pos[0], cam.target[2] - cam.pos[2]);
      return;
    }

    cam.yaw -= mouseDelta.x * 0.0042;
    cam.pitch = clamp(cam.pitch + mouseDelta.y * 0.0034, 0.04, 0.82);

    // Gentle auto-follow behind driving rover or sailing skiff when mouse is idle
    if (actors.mode === 'rover' && Math.abs(actors.rover.speed) > 4 && Math.abs(mouseDelta.x) < 0.1) {
      const diff = Math.atan2(Math.sin(actors.rover.yaw - cam.yaw), Math.cos(actors.rover.yaw - cam.yaw));
      cam.yaw += diff * clamp(2.8 * dt, 0, 1);
    } else if (actors.mode === 'skiff' && Math.abs(actors.skiff.speed) > 3 && Math.abs(mouseDelta.x) < 0.1) {
      const diff = Math.atan2(Math.sin(actors.skiff.yaw - cam.yaw), Math.cos(actors.skiff.yaw - cam.yaw));
      cam.yaw += diff * clamp(2.2 * dt, 0, 1);
    }

    const desiredDist = actors.mode === 'rover' ? 14.5 : actors.mode === 'skiff' ? 18.0 : actors.player.gliding ? 14.0 : 10.8;
    cam.distance = lerp(cam.distance, desiredDist, clamp(5 * dt, 0, 1));

    const focus = actors.mode === 'rover'
      ? [actors.rover.x, actors.rover.y + 2.6, actors.rover.z]
      : actors.mode === 'skiff'
        ? [actors.skiff.x, actors.skiff.y + 3.2, actors.skiff.z]
        : [actors.player.x, actors.player.y + 2.35, actors.player.z];

    const horiz = Math.cos(cam.pitch) * cam.distance;
    const rawPos = [
      focus[0] - Math.sin(cam.yaw) * horiz,
      focus[1] + Math.sin(cam.pitch) * cam.distance + 1.4,
      focus[2] - Math.cos(cam.yaw) * horiz,
    ];
    const minY = Math.max(1.4, surfaceHeightAt(rawPos[0], rawPos[2]) + 1.8);
    if (rawPos[1] < minY) rawPos[1] = minY;

    const smooth = clamp(9.5 * dt, 0, 1);
    cam.pos = lerpVec3(cam.pos, rawPos, smooth);
    // Look slightly ahead of the actor toward the horizon so landmarks frame heroically!
    const lookAhead = actors.mode === 'foot' ? 4.5 : 8.5;
    const desiredTarget = [
      focus[0] + Math.sin(cam.yaw) * lookAhead,
      focus[1] + 0.85,
      focus[2] + Math.cos(cam.yaw) * lookAhead,
    ];
    cam.target = lerpVec3(cam.target, desiredTarget, smooth);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  collectActorDrawList(actors, elapsed) {
    const draws = [];
    const { player, rover, skiff } = actors;

    // 1. Traveler character (visible both on foot and seated in open-cockpit rover / skiff!)
    const bob = actors.mode === 'foot' && player.grounded ? Math.abs(Math.sin(player.stridePhase)) * 0.14 : 0;
    const bodyModel = mat4TRS([player.x, player.y + bob, player.z], player.yaw, player.gliding ? 0.25 : 0, 0);
    draws.push({ gpu: this.travelerGpu.body, model: bodyModel });

    if (actors.mode === 'foot') {
      const swing = player.grounded ? Math.sin(player.stridePhase) * clamp(player.speed / 12, 0, 1) * 0.65 : 0.28;
      const c = Math.cos(player.yaw), s = Math.sin(player.yaw);
      const off = (lx, ly, lz) => [player.x + lx * c + lz * s, player.y + ly + bob, player.z - lx * s + lz * c];
      draws.push({ gpu: this.travelerGpu.leg, model: mat4TRS(off(-0.18, 0.85, 0), player.yaw, swing, 0) });
      draws.push({ gpu: this.travelerGpu.leg, model: mat4TRS(off(0.18, 0.85, 0), player.yaw, -swing, 0) });
      const armPitch = player.gliding ? -2.4 : -swing * 0.85;
      draws.push({ gpu: this.travelerGpu.arm, model: mat4TRS(off(-0.44, 1.62, 0), player.yaw, armPitch, 0) });
      draws.push({ gpu: this.travelerGpu.arm, model: mat4TRS(off(0.44, 1.62, 0), player.yaw, player.gliding ? -2.4 : swing * 0.85, 0) });
      if (player.gliding) {
        draws.push({ gpu: this.travelerGpu.glider, model: mat4TRS(off(0, 2.75, -0.1), player.yaw, 0.08, 0) });
      }
    }

    // 2. Zephyr Rover + 4 spinning/steering off-road wheels
    const roverModel = mat4TRS([rover.x, rover.y, rover.z], rover.yaw, rover.pitch, rover.roll);
    draws.push({ gpu: this.roverGpu.chassis, model: roverModel });
    const wheelOffsets = [
      { lx: -1.24, ly: 0.68, lz: 1.42, front: true },
      { lx:  1.24, ly: 0.68, lz: 1.42, front: true },
      { lx: -1.24, ly: 0.68, lz: -1.42, front: false },
      { lx:  1.24, ly: 0.68, lz: -1.42, front: false },
    ];
    for (const w of wheelOffsets) {
      const localM = mat4TRS([w.lx, w.ly, w.lz], w.front ? rover.steer : 0, rover.wheelSpin, 0);
      draws.push({ gpu: this.roverGpu.wheel, model: mat4Multiply(roverModel, localM) });
    }

    // 3. Tide Skiff sailboat
    const skiffModel = mat4TRS([skiff.x, skiff.y, skiff.z], skiff.yaw, skiff.pitch, skiff.roll);
    draws.push({ gpu: this.skiffGpu, model: skiffModel });

    // 4. Circling seabirds over Sapphire Bay & landmarks
    for (const b of this.birds) {
      const a = b.angle + elapsed * b.speed;
      const bx = b.cx + Math.cos(a) * b.radius;
      const bz = b.cz + Math.sin(a) * b.radius;
      const by = b.cy + Math.sin(elapsed * 2.2 + b.angle) * 1.4;
      const yaw = Math.atan2(-Math.sin(a) * Math.sign(b.speed), Math.cos(a) * Math.sign(b.speed));
      draws.push({ gpu: this.birdVao, model: mat4TRS([bx, by, bz], yaw, 0, Math.sign(b.speed) * 0.24, [b.scale, b.scale, b.scale]) });
    }

    // 5. Living aquatic wildlife: gliding ocean manta rays & playfully leaping bay dolphins!
    if (this.wildlife) {
      const poses = sampleWildlifePose(this.wildlife, elapsed, (x, y, z, vx, vy, vz, c, s, l) => this.emitParticle(x, y, z, vx, vy, vz, c, s, l));
      for (const m of poses.mantaPoses) {
        draws.push({ gpu: this.mantaGpu, model: mat4TRS(m.pos, m.yaw, m.pitch, m.roll, [m.scale, m.scale, m.scale]) });
      }
      for (const d of poses.dolphinPoses) {
        if (d.pos[1] > -0.9) {
          draws.push({ gpu: this.dolphinGpu, model: mat4TRS(d.pos, d.yaw, d.pitch, d.roll, [d.scale, d.scale, d.scale]) });
        }
      }
    }

    return draws;
  }

  render(state, elapsed) {
    const gl = this.gl;
    this.resize();
    const awakening = state.transform ? state.transform.awakening : 0;
    const atm = sampleAtmosphere(state.timeOfDay, awakening);
    const cam = this.camera;
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);

    const proj = mat4Perspective(52 * (Math.PI / 180), aspect, 0.6, 1600);
    const view = mat4LookAt(cam.pos, cam.target, [0, 1, 0]);
    const viewProj = mat4Multiply(proj, view);
    const invViewProj = invertMat4(viewProj);

    // Directional shadow frustum centered ahead of the camera so both foreground and mid-distance landmarks cast crisp shadows
    const fwdX = Math.sin(cam.yaw), fwdZ = Math.cos(cam.yaw);
    const shadowCenter = [cam.target[0] + fwdX * 70, 18, cam.target[2] + fwdZ * 70];
    const lightEye = [
      shadowCenter[0] + atm.sunDir[0] * 340,
      shadowCenter[1] + atm.sunDir[1] * 340,
      shadowCenter[2] + atm.sunDir[2] * 340,
    ];
    const lightView = mat4LookAt(lightEye, shadowCenter, [0, 1, 0]);
    const lightProj = mat4Ortho(-230, 230, -230, 230, 40, 760);
    const lightVP = mat4Multiply(lightProj, lightView);

    const identity = mat4Identity();
    const actorDraws = this.collectActorDrawList(state.actors, elapsed);

    // Add raised Prism Light-Bridges & Sea Buoy Sprint Gates to solid shadow-casting draw list
    if (state.transform) {
      for (const br of state.transform.bridges) {
        if (br.rise <= 0.02) continue;
        const entry = this.prismBridgeGpus.get(br.id);
        if (!entry) continue;
        const yOff = -(1 - br.rise) * 9.0;
        actorDraws.push({ gpu: entry.gpu, model: mat4TRS([entry.x0, yOff, entry.z0], entry.yaw, 0, 0) });
      }
      for (const g of state.transform.buoyGates) {
        const bob = Math.sin(elapsed * 2.1 + g.x * 0.1) * 0.18;
        actorDraws.push({ gpu: this.buoyGateGpu, model: mat4TRS([g.x, bob, g.z], g.yaw, 0, Math.sin(elapsed * 1.5 + g.z) * 0.05) });
      }
    }
    const animDraws = this.animParts.map((p) => {
      let m;
      if (p.kind === 'windmill') {
        m = mat4TRS(p.pos, p.yaw, 0, elapsed * p.speed);
      } else if (p.kind === 'armillary') {
        m = mat4TRS(p.pos, elapsed * p.speed, Math.sin(elapsed * 0.2) * 0.16, 0);
      } else {
        m = mat4TRS(p.pos, p.yaw + elapsed * p.speed, 0, 0);
      }
      return { ...p, model: m };
    });

    // ---- PASS 1: 2048x2048 Directional Shadow Map ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2.5, 4.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    const sh = this.progs.shadow;
    gl.useProgram(sh.prog);
    gl.uniformMatrix4fv(sh.u.uLightVP, false, lightVP);

    gl.uniformMatrix4fv(sh.u.uModel, false, identity);
    gl.bindVertexArray(this.terrainVao.vao);
    gl.drawElements(gl.TRIANGLES, this.terrainVao.count, this.terrainVao.type, 0);
    gl.bindVertexArray(this.landmarkVao.vao);
    gl.drawElements(gl.TRIANGLES, this.landmarkVao.count, this.landmarkVao.type, 0);

    for (const d of animDraws) {
      if (d.translucent) continue;
      gl.uniformMatrix4fv(sh.u.uModel, false, d.model);
      gl.bindVertexArray(d.gpu.vao);
      gl.drawElements(gl.TRIANGLES, d.gpu.count, d.gpu.type, 0);
    }
    for (const d of actorDraws) {
      gl.uniformMatrix4fv(sh.u.uModel, false, d.model);
      gl.bindVertexArray(d.gpu.vao);
      gl.drawElements(gl.TRIANGLES, d.gpu.count, d.gpu.type, 0);
    }

    // Instanced shadow casters (pines, cypresses, rocks)
    const shInst = this.progs.shadowInst;
    gl.useProgram(shInst.prog);
    gl.uniformMatrix4fv(shInst.u.uLightVP, false, lightVP);
    for (const f of this.foliageSets) {
      if (f.name === 'flowers') continue;
      gl.bindVertexArray(f.gpu.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, f.gpu.count, f.gpu.type, 0, f.gpu.instances);
    }

    // ---- PASS 2: Main Viewport ----
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(atm.fogColor[0], atm.fogColor[1], atm.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 2A. Atmospheric Sky Dome & Painted Clouds
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    const sky = this.progs.sky;
    gl.useProgram(sky.prog);
    gl.uniformMatrix4fv(sky.u.uInvViewProj, false, invViewProj);
    gl.uniform3fv(sky.u.uCamPos, cam.pos);
    gl.uniform3fv(sky.u.uSunDir, atm.sunDir);
    gl.uniform3fv(sky.u.uSunColor, atm.sunColor);
    gl.uniform3fv(sky.u.uSkyZenith, atm.skyZenith);
    gl.uniform3fv(sky.u.uSkyHorizon, atm.skyHorizon);
    gl.uniform1f(sky.u.uTime, elapsed);
    gl.uniform1f(sky.u.uAurora, atm.aurora);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

    // 2B. Multi-Biome Splatted Terrain with Roads & PCF Shadows
    const ter = this.progs.terrain;
    gl.useProgram(ter.prog);
    gl.uniformMatrix4fv(ter.u.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(ter.u.uLightVP, false, lightVP);
    gl.uniform3fv(ter.u.uCamPos, cam.pos);
    gl.uniform3fv(ter.u.uSunDir, atm.sunDir);
    gl.uniform3fv(ter.u.uSunColor, atm.sunColor);
    gl.uniform3fv(ter.u.uAmbientSky, atm.ambientSky);
    gl.uniform3fv(ter.u.uAmbientGround, atm.ambientGround);
    gl.uniform3fv(ter.u.uFogColor, atm.fogColor);
    gl.uniform1i(ter.u.uShadowMap, 0);
    gl.bindVertexArray(this.terrainVao.vao);
    gl.drawElements(gl.TRIANGLES, this.terrainVao.count, this.terrainVao.type, 0);

    // 2C. Iconic 3D Landmarks, Animated Rotors, Traveler & Vehicles
    const mp = this.progs.mesh;
    gl.useProgram(mp.prog);
    gl.uniformMatrix4fv(mp.u.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(mp.u.uLightVP, false, lightVP);
    gl.uniform3fv(mp.u.uCamPos, cam.pos);
    gl.uniform3fv(mp.u.uSunDir, atm.sunDir);
    gl.uniform3fv(mp.u.uSunColor, atm.sunColor);
    gl.uniform3fv(mp.u.uAmbientSky, atm.ambientSky);
    gl.uniform3fv(mp.u.uAmbientGround, atm.ambientGround);
    gl.uniform3fv(mp.u.uFogColor, atm.fogColor);
    gl.uniform1f(mp.u.uLanternGlow, atm.lanternGlow);
    gl.uniform1f(mp.u.uAlpha, 1.0);
    gl.uniform1i(mp.u.uShadowMap, 0);

    gl.uniformMatrix4fv(mp.u.uModel, false, identity);
    gl.bindVertexArray(this.landmarkVao.vao);
    gl.drawElements(gl.TRIANGLES, this.landmarkVao.count, this.landmarkVao.type, 0);

    for (const d of animDraws) {
      if (d.translucent) continue;
      gl.uniformMatrix4fv(mp.u.uModel, false, d.model);
      gl.bindVertexArray(d.gpu.vao);
      gl.drawElements(gl.TRIANGLES, d.gpu.count, d.gpu.type, 0);
    }
    for (const d of actorDraws) {
      gl.uniformMatrix4fv(mp.u.uModel, false, d.model);
      gl.bindVertexArray(d.gpu.vao);
      gl.drawElements(gl.TRIANGLES, d.gpu.count, d.gpu.type, 0);
    }

    // 2D. Instanced Swaying Trees, Rocks, Wildflowers & Roadside Lanterns
    const ip = this.progs.inst;
    gl.useProgram(ip.prog);
    gl.uniformMatrix4fv(ip.u.uViewProj, false, viewProj);
    gl.uniformMatrix4fv(ip.u.uLightVP, false, lightVP);
    gl.uniform3fv(ip.u.uCamPos, cam.pos);
    gl.uniform3fv(ip.u.uSunDir, atm.sunDir);
    gl.uniform3fv(ip.u.uSunColor, atm.sunColor);
    gl.uniform3fv(ip.u.uAmbientSky, atm.ambientSky);
    gl.uniform3fv(ip.u.uAmbientGround, atm.ambientGround);
    gl.uniform3fv(ip.u.uFogColor, atm.fogColor);
    gl.uniform1f(ip.u.uLanternGlow, atm.lanternGlow);
    gl.uniform1f(ip.u.uAlpha, 1.0);
    gl.uniform1f(ip.u.uTime, elapsed);
    gl.uniform1i(ip.u.uShadowMap, 0);

    for (const f of this.foliageSets) {
      gl.uniform1f(ip.u.uSway, f.sway);
      gl.bindVertexArray(f.gpu.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, f.gpu.count, f.gpu.type, 0, f.gpu.instances);
    }

    // 2E. Sparkling Stylized Ocean & Azure Gorge Water
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const wp = this.progs.water;
    gl.useProgram(wp.prog);
    gl.uniformMatrix4fv(wp.u.uViewProj, false, viewProj);
    gl.uniform3fv(wp.u.uCamPos, cam.pos);
    gl.uniform3fv(wp.u.uSunDir, atm.sunDir);
    gl.uniform3fv(wp.u.uSunColor, atm.sunColor);
    gl.uniform3fv(wp.u.uSkyZenith, atm.skyZenith);
    gl.uniform3fv(wp.u.uSkyHorizon, atm.skyHorizon);
    gl.uniform3fv(wp.u.uFogColor, atm.fogColor);
    gl.uniform1f(wp.u.uTime, elapsed);
    gl.bindVertexArray(this.waterVao.vao);
    gl.drawElements(gl.TRIANGLES, this.waterVao.count, this.waterVao.type, 0);

    // 2F. Translucent Cascading Azure Gorge Waterfall, Tapered Tide Skiff V-Wake, Volumetric Fresnel Cones & FX
    gl.depthMask(false);
    const fx = this.progs.fx;
    gl.useProgram(fx.prog);
    gl.uniformMatrix4fv(fx.u.uViewProj, false, viewProj);

    // Cascading foaming waterfall tumbling into Azure Gorge visibly framed beside Sun-Arch Viaduct
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.fxGpu.waterfall.vao);
    const wfPulse = 0.94 + 0.06 * Math.sin(elapsed * 5.2);
    gl.uniform4fv(fx.u.uTint, [1.0, 1.0, 1.0, 0.92 * wfPulse]);
    gl.uniformMatrix4fv(fx.u.uModel, false, mat4TRS([21.0, 0, -44.0], 0.18, 0, 0, [1.25, 1.12, 1.25]));
    gl.drawElements(gl.TRIANGLES, this.fxGpu.waterfall.count, this.fxGpu.waterfall.type, 0);

    // Tapered white foaming V-wake ribbons trailing cleanly behind the moving Tide Skiff
    const sk = state.actors.skiff;
    if (Math.abs(sk.speed) > 1.8) {
      const wakeScale = clamp(Math.abs(sk.speed) / 20, 0.35, 1.25);
      gl.bindVertexArray(this.fxGpu.skiffWake.vao);
      gl.uniform4fv(fx.u.uTint, [1.0, 1.0, 1.0, clamp(wakeScale * 0.92, 0.3, 0.95)]);
      gl.uniformMatrix4fv(fx.u.uModel, false, mat4TRS([sk.x, 0.06, sk.z], sk.yaw, 0, 0, [1.0, 1.0, wakeScale]));
      gl.drawElements(gl.TRIANGLES, this.fxGpu.skiffWake.count, this.fxGpu.skiffWake.type, 0);
    }

    // Soft translucent additive volumetric Fresnel light cones sweeping from Solstice Lighthouse!
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindVertexArray(this.fxGpu.fresnelCone.vao);
    const coneIntensity = 0.62 + atm.lanternGlow * 0.42;
    gl.uniform4fv(fx.u.uTint, [1.0, 0.94, 0.72, coneIntensity]);
    gl.uniformMatrix4fv(fx.u.uModel, false, mat4TRS(this.lighthouseLens, 0.78 + elapsed * 0.45, 0, 0));
    gl.drawElements(gl.TRIANGLES, this.fxGpu.fresnelCone.count, this.fxGpu.fresnelCone.type, 0);

    // Beacon light pillars rising into the horizon sky!
    gl.bindVertexArray(this.fxGpu.beam.vao);
    for (const b of state.quest.beacons) {
      const pulse = 0.88 + 0.12 * Math.sin(elapsed * 2.4 + b.x * 0.05);
      const radius = b.lit ? 1.55 * pulse : 0.72 * pulse;
      const height = b.lit ? 96 : 46;
      const m = mat4TRS([b.x, b.y, b.z], elapsed * 0.6, 0, 0, [radius, height, radius]);
      gl.uniform4fv(fx.u.uTint, b.lit ? [1.0, 0.9, 0.48, 0.72] : [1.0, 0.54, 0.28, 0.44]);
      gl.uniformMatrix4fv(fx.u.uModel, false, m);
      gl.drawElements(gl.TRIANGLES, this.fxGpu.beam.count, this.fxGpu.beam.type, 0);
    }

    // Converging parabolic Solstice Sky-Arc conduits curving from every kindled Beacon into Celestial Observatory!
    if (state.transform && state.transform.skyArcs.length > 0) {
      const arcKey = state.transform.skyArcs.map((a) => a.id).join(',');
      if (arcKey !== this.skyArcCacheKey) {
        this.skyArcCacheKey = arcKey;
        this.skyArcGpus = state.transform.skyArcs.map((a) => this.uploadFx(buildSkyArcFx(a.from, a.to, a.apexBoost)));
      }
      const arcPulse = 0.76 + 0.24 * Math.sin(elapsed * 2.8);
      gl.uniform4fv(fx.u.uTint, [1.0, 0.95, 0.76, 0.72 * arcPulse]);
      gl.uniformMatrix4fv(fx.u.uModel, false, identity);
      for (const arcGpu of this.skyArcGpus) {
        gl.bindVertexArray(arcGpu.vao);
        gl.drawElements(gl.TRIANGLES, arcGpu.count, arcGpu.type, 0);
      }
    }

    // Soaring Golden Thermal Updraft Sky-Rings for aerial Wind-Glider boost chains!
    if (state.transform) {
      gl.bindVertexArray(this.fxGpu.thermalRing.vao);
      for (const ring of state.transform.thermalRings) {
        if (!ring.active) continue;
        const pulse = 0.94 + 0.06 * Math.sin(elapsed * 3.4 + ring.x * 0.08);
        const bob = Math.sin(elapsed * 1.8 + ring.z * 0.06) * 0.65;
        const m = mat4TRS([ring.x, ring.y + bob, ring.z], ring.yaw, 0, elapsed * 0.85, [pulse, pulse, pulse]);
        gl.uniform4fv(fx.u.uTint, ring.cooldown > 0 ? [0.45, 0.98, 1.0, 0.88] : [1.0, 0.88, 0.46, 0.68]);
        gl.uniformMatrix4fv(fx.u.uModel, false, m);
        gl.drawElements(gl.TRIANGLES, this.fxGpu.thermalRing.count, this.fxGpu.thermalRing.type, 0);
      }
    }

    // Silky glowing wingtip contrail ribbons streaming behind the Wind-Glider in flight!
    if (state.actors.mode === 'foot' && state.actors.player.gliding) {
      const p = state.actors.player;
      gl.bindVertexArray(this.fxGpu.wingTrail.vao);
      gl.uniform4fv(fx.u.uTint, p.glideBoost > 0 ? [1.0, 0.92, 0.56, 0.92] : [0.92, 0.98, 1.0, 0.78]);
      gl.uniformMatrix4fv(fx.u.uModel, false, mat4TRS([p.x, p.y, p.z], p.yaw, 0.1, 0));
      gl.drawElements(gl.TRIANGLES, this.fxGpu.wingTrail.count, this.fxGpu.wingTrail.type, 0);
    }

    // Custom Map Pin beam if placed
    if (state.quest.customPin) {
      const cp = state.quest.customPin;
      const py = Math.max(0.5, surfaceHeightAt(cp.x, cp.z));
      const m = mat4TRS([cp.x, py, cp.z], elapsed, 0, 0, [1.5, 95, 1.5]);
      gl.uniform4fv(fx.u.uTint, [0.36, 0.96, 1.0, 0.85]);
      gl.uniformMatrix4fv(fx.u.uModel, false, m);
      gl.drawElements(gl.TRIANGLES, this.fxGpu.beam.count, this.fxGpu.beam.type, 0);
    }

    // Floating glowing Golden Route Chevrons along the road ahead of the player!
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4fv(fx.u.uTint, state.quest.customPin ? [0.42, 0.96, 1.0, 0.95] : [1.0, 0.92, 0.52, 0.95]);
    if (state.quest.route && state.quest.route.samples.length > 1) {
      gl.bindVertexArray(this.fxGpu.chevron.vao);
      const samples = state.quest.route.samples;
      const px = state.actors.player.x, pz = state.actors.player.z;
      let drawn = 0;
      for (let i = 1; i < samples.length && drawn < 14; i++) {
        const s = samples[i];
        const dist = Math.hypot(s.x - px, s.z - pz);
        if (dist < 10 || dist > 230) continue;
        const bobY = Math.sin(elapsed * 3.0 - i * 0.55) * 0.35;
        const scale = 1.05 + 0.12 * Math.sin(elapsed * 3.0 - i * 0.55);
        const m = mat4TRS([s.x, s.y + 1.55 + bobY, s.z], s.yaw, 0, 0, [scale, scale, scale]);
        gl.uniformMatrix4fv(fx.u.uModel, false, m);
        gl.drawElements(gl.TRIANGLES, this.fxGpu.chevron.count, this.fxGpu.chevron.type, 0);
        drawn++;
      }
    }

    // Spinning collectible Sun-Relic Crystals
    gl.uniform4fv(fx.u.uTint, [1.0, 1.0, 1.0, 1.0]);
    gl.bindVertexArray(this.fxGpu.relic.vao);
    for (const r of state.quest.relics) {
      if (r.collected) continue;
      if (Math.hypot(r.x - cam.pos[0], r.z - cam.pos[2]) > 280) continue;
      const ry = r.y + Math.sin(elapsed * 2.6 + r.x) * 0.42;
      const m = mat4TRS([r.x, ry, r.z], elapsed * 1.9 + r.z * 0.1, 0, 0, [1.05, 1.05, 1.05]);
      gl.uniformMatrix4fv(fx.u.uModel, false, m);
      gl.drawElements(gl.TRIANGLES, this.fxGpu.relic.count, this.fxGpu.relic.type, 0);
    }

    // Dynamic Dust, Water Wake & Beacon Ember Particles
    if (this.particles.length > 0) {
      gl.bindVertexArray(this.fxGpu.particle.vao);
      for (const p of this.particles) {
        const t = clamp(p.life / p.maxLife, 0, 1);
        const sc = p.size * (0.5 + 0.7 * (1 - t));
        const m = mat4TRS([p.x, p.y, p.z], elapsed + p.x, elapsed * 0.7, 0, [sc, sc, sc]);
        gl.uniform4fv(fx.u.uTint, [p.color[0], p.color[1], p.color[2], t * 0.62]);
        gl.uniformMatrix4fv(fx.u.uModel, false, m);
        gl.drawElements(gl.TRIANGLES, this.fxGpu.particle.count, this.fxGpu.particle.type, 0);
      }
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
