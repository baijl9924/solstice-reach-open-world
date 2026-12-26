// Heightfield-accurate topographic shaded-relief map generator, live minimap, and interactive full World Map.

import { LANDMARKS } from './config.js';
import { clamp, lerp, smoothstep } from './math.js';
import { biomeAt, ROAD_SEGMENTS, roadInfoAt, terrainHeight, terrainNormalAt } from './terrain.js';

export const MAP_BOUNDS = {
  minX: -340,
  maxX: 340,
  minZ: -335,
  maxZ: 345,
};

const REGION_LABELS = [
  { name: 'FROSTPINE RIDGE', x: -18, z: -275, color: 'rgba(232, 245, 255, 0.85)' },
  { name: 'EMERALD HIGHLANDS', x: -195, z: -98, color: 'rgba(232, 252, 224, 0.82)' },
  { name: 'AMBER CANYON', x: 205, z: -78, color: 'rgba(255, 232, 198, 0.84)' },
  { name: 'AZURE GORGE', x: 24, z: -64, color: 'rgba(182, 246, 255, 0.88)' },
  { name: 'SAPPHIRE BAY', x: 16, z: 166, color: 'rgba(176, 240, 252, 0.84)' },
  { name: 'SEAGULL ISLE', x: 66, z: 242, color: 'rgba(246, 238, 214, 0.82)' },
];

export class CartographyMap {
  constructor() {
    this.texSize = 512;
    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = this.texSize;
    this.baseCanvas.height = this.texSize;
    this.renderBaseRelief();
  }

  worldToTex(x, z) {
    const u = (x - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    const v = (z - MAP_BOUNDS.minZ) / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ);
    return [u * this.texSize, v * this.texSize];
  }

  // Generate pixel-accurate shaded relief & topographic contour map directly from terrainHeight().
  renderBaseRelief() {
    const size = this.texSize;
    const ctx = this.baseCanvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const spanX = MAP_BOUNDS.maxX - MAP_BOUNDS.minX;
    const spanZ = MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ;

    for (let py = 0; py < size; py++) {
      const z = MAP_BOUNDS.minZ + (py / (size - 1)) * spanZ;
      for (let px = 0; px < size; px++) {
        const x = MAP_BOUNDS.minX + (px / (size - 1)) * spanX;
        const y = terrainHeight(x, z);
        const idx = (py * size + px) * 4;

        let r, g, b;
        if (y < 0) {
          // Bathymetric ocean depth shading with coastal turquoise shelf & depth rings
          const depth = clamp(-y / 14, 0, 1);
          r = lerp(42, 16, depth);
          g = lerp(156, 56, depth);
          b = lerp(168, 98, depth);
          if (y > -0.7) {
            // Crisp foam shoreline halo
            r = lerp(r, 224, 0.65);
            g = lerp(g, 242, 0.65);
            b = lerp(b, 245, 0.65);
          } else if (Math.abs((y % 3.5)) < 0.16) {
            r += 12; g += 18; b += 18;
          }
        } else {
          const n = terrainNormalAt(x, z);
          const hill = clamp(0.68 + (n[0] * -0.58 + n[1] * 0.42 + n[2] * -0.45) * 0.52, 0.48, 1.24);
          const bio = biomeAt(x, z, y);
          const road = roadInfoAt(x, z);

          // Parchment-inspired rich natural relief palette matching the 3D world biomes
          let br = 94, bg = 152, bb = 82; // Emerald meadow
          if (bio.canyon > 0.05) {
            br = lerp(br, 206, bio.canyon);
            bg = lerp(bg, 128, bio.canyon);
            bb = lerp(bb, 78, bio.canyon);
          }
          if (bio.alpine > 0.05) {
            br = lerp(br, 74, bio.alpine * 0.7);
            bg = lerp(bg, 118, bio.alpine * 0.7);
            bb = lerp(bb, 88, bio.alpine * 0.7);
          }
          // Sandy beach collar
          const beach = 1 - smoothstep(0.6, 3.6, y);
          br = lerp(br, 218, beach);
          bg = lerp(bg, 198, beach);
          bb = lerp(bb, 148, beach);
          // Snow-capped northern summit
          const snow = smoothstep(46, 56, y) * bio.alpine;
          br = lerp(br, 236, snow);
          bg = lerp(bg, 243, snow);
          bb = lerp(bb, 250, snow);

          r = br * hill;
          g = bg * hill;
          b = bb * hill;

          // Crisp topographic elevation contour rings every 8m
          const mod = y % 8;
          if (mod < 0.42 || mod > 7.58) {
            r *= 0.84; g *= 0.84; b *= 0.84;
          }
          // Warm road surface painted directly on map
          if (road.factor > 0.15 && !road.isBridge) {
            const rw = clamp(road.factor, 0, 1);
            r = lerp(r, 232, rw * 0.82);
            g = lerp(g, 206, rw * 0.82);
            b = lerp(b, 152, rw * 0.82);
          }
        }
        data[idx] = clamp(Math.round(r), 0, 255);
        data[idx + 1] = clamp(Math.round(g), 0, 255);
        data[idx + 2] = clamp(Math.round(b), 0, 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw crisp vector road lines, Sun-Arch Viaduct, and Lantern Harbor pier over relief base
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const seg of ROAD_SEGMENTS) {
      const [ax, ay] = this.worldToTex(seg.a.x, seg.a.z);
      const [bx, by] = this.worldToTex(seg.b.x, seg.b.z);
      ctx.strokeStyle = seg.isViaduct ? '#fff0c2' : 'rgba(246, 224, 174, 0.85)';
      ctx.lineWidth = seg.isViaduct ? 4.5 : 2.3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
    // Harbor wooden pier
    const [p0x, p0y] = this.worldToTex(-90, 152);
    const [p1x, p1y] = this.worldToTex(-90, 192);
    const [d0x, d0y] = this.worldToTex(-105, 190);
    const [d1x, d1y] = this.worldToTex(-72, 190);
    ctx.strokeStyle = '#d4a36a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y);
    ctx.moveTo(d0x, d0y); ctx.lineTo(d1x, d1y);
    ctx.stroke();

    // Subtle cartographic graticule lines
    ctx.strokeStyle = 'rgba(255, 245, 220, 0.09)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const p = (i / 8) * size;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }
    ctx.restore();
  }

  drawLandmarkIcon(ctx, x, y, lm, beacon, isTracked, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (isTracked) {
      ctx.strokeStyle = '#ffe57f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const lit = beacon ? beacon.lit : false;
    ctx.fillStyle = !lm.beacon ? '#1b2b3e' : lit ? '#16383a' : '#2a1c22';
    ctx.strokeStyle = !lm.beacon ? '#f5c96b' : lit ? '#4fe3d4' : '#ff8c42';
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mini architectural glyph inside badge
    ctx.fillStyle = !lm.beacon ? '#f5c96b' : lit ? '#fff7c2' : '#ffb870';
    if (lm.icon === 'lighthouse') {
      ctx.fillRect(-2, -4.5, 4, 9);
      ctx.beginPath(); ctx.arc(0, -4.5, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (lm.icon === 'windmill') {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5);
      ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5);
      ctx.stroke();
    } else if (lm.icon === 'viaduct') {
      ctx.fillRect(-5, -2.5, 10, 2);
      ctx.fillRect(-4.5, -0.5, 2, 4.5);
      ctx.fillRect(-1, -0.5, 2, 4.5);
      ctx.fillRect(2.5, -0.5, 2, 4.5);
    } else if (lm.icon === 'observatory') {
      ctx.beginPath(); ctx.arc(0, 2, 4.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-0.8, -5.5, 1.6, 4);
    } else if (lm.icon === 'sundial') {
      ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(3, -5); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(0, -4.8); ctx.lineTo(4.8, 0); ctx.lineTo(0, 4.8); ctx.lineTo(-4.8, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  drawPlayerArrow(ctx, x, y, yaw, size = 8.5) {
    ctx.save();
    ctx.translate(x, y);
    // World yaw = atan2(dx, dz): North (-Z) is yaw = PI, East (+X) is yaw = PI/2.
    // Canvas +Y is South (+Z), so rotate by (PI - yaw) so arrow tip (0, -size) points toward (sin(yaw), cos(yaw)).
    ctx.rotate(Math.PI - yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ef4d3d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.25);
    ctx.lineTo(size * 0.78, size * 0.9);
    ctx.lineTo(0, size * 0.42);
    ctx.lineTo(-size * 0.78, size * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  renderMinimap(canvas, state, camYaw) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const px = state.actors.player.x;
    const pz = state.actors.player.z;

    // North-up zoomed window centered near player (280m across)
    const viewSpan = 340;
    const toMini = (wx, wz) => [
      w * 0.5 + ((wx - px) / viewSpan) * w,
      h * 0.5 + ((wz - pz) / viewSpan) * h,
    ];

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e355c';
    ctx.fillRect(0, 0, w, h);

    // Draw aligned slice of pre-rendered shaded relief map
    const [sx, sy] = this.worldToTex(px - viewSpan * 0.5, pz - viewSpan * 0.5);
    const sw = (viewSpan / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX)) * this.texSize;
    const sh = (viewSpan / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ)) * this.texSize;
    ctx.drawImage(this.baseCanvas, sx, sy, sw, sh, 0, 0, w, h);

    // Subtle field-of-view cone showing camera look direction
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(Math.PI - camYaw);
    const fovGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
    fovGrad.addColorStop(0, 'rgba(255, 244, 196, 0.34)');
    fovGrad.addColorStop(1, 'rgba(255, 244, 196, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 56, -Math.PI * 0.5 - 0.5, -Math.PI * 0.5 + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Active raised Prism Light-Bridges glowing cyan-gold on the live minimap!
    if (state.transform) {
      for (const br of state.transform.bridges) {
        if (br.rise < 0.3) continue;
        const [x0, y0] = toMini(br.x0, br.z0);
        const [x1, y1] = toMini(br.x1, br.z1);
        ctx.save();
        ctx.strokeStyle = '#4ff5f0';
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = '#ffe994';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.restore();
      }
      for (const r of state.transform.thermalRings) {
        if (!r.active) continue;
        const [rx, ry] = toMini(r.x, r.z);
        if (rx < -8 || rx > w + 8 || ry < -8 || ry > h + 8) continue;
        ctx.strokeStyle = 'rgba(255, 218, 102, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Active dashed golden route line
    if (state.quest.route && state.quest.route.samples.length > 1) {
      ctx.save();
      ctx.strokeStyle = state.quest.customPin ? '#5ef2ff' : '#ffd86b';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      state.quest.route.samples.forEach((pt, idx) => {
        const [mx, my] = toMini(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Uncollected Sun-Relic pips
    for (const r of state.quest.relics) {
      if (r.collected) continue;
      const [rx, ry] = toMini(r.x, r.z);
      if (rx < -8 || rx > w + 8 || ry < -8 || ry > h + 8) continue;
      ctx.fillStyle = '#6cf7ef';
      ctx.beginPath(); ctx.arc(rx, ry, 2.7, 0, Math.PI * 2); ctx.fill();
    }

    // Vehicle markers (Zephyr Rover & Tide Skiff)
    const [rvx, rvy] = toMini(state.actors.rover.x, state.actors.rover.z);
    ctx.fillStyle = '#ff9d42';
    ctx.strokeStyle = '#182230';
    ctx.lineWidth = 1.6;
    ctx.fillRect(rvx - 4.5, rvy - 4.5, 9, 9);
    ctx.strokeRect(rvx - 4.5, rvy - 4.5, 9, 9);

    const [skx, sky] = toMini(state.actors.skiff.x, state.actors.skiff.z);
    ctx.fillStyle = '#4fe3d4';
    ctx.beginPath();
    ctx.moveTo(skx, sky - 5.5); ctx.lineTo(skx + 5, sky + 4); ctx.lineTo(skx - 5, sky + 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Landmarks
    for (const lm of LANDMARKS) {
      const [lx, ly] = toMini(lm.x, lm.z);
      const b = state.quest.beacons.find((x) => x.id === lm.id);
      this.drawLandmarkIcon(ctx, clamp(lx, 12, w - 12), clamp(ly, 12, h - 12), lm, b, state.quest.trackedLandmarkId === lm.id && !state.quest.customPin, 0.78);
    }

    // Custom pin
    if (state.quest.customPin) {
      const [cx, cy] = toMini(state.quest.customPin.x, state.quest.customPin.z);
      ctx.fillStyle = '#5ef2ff';
      ctx.strokeStyle = '#0d1a28';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(clamp(cx, 10, w - 10), clamp(cy, 10, h - 10), 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Player heading arrow at center
    this.drawPlayerArrow(ctx, w * 0.5, h * 0.5, state.actors.player.yaw, 7.2);

    // North badge & subtle dark border vignette
    ctx.fillStyle = 'rgba(14, 23, 35, 0.85)';
    ctx.beginPath(); ctx.arc(w * 0.5, 13, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5c96b';
    ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', w * 0.5, 13.5);
  }

  getWorldMapTransform(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const pad = 16;
    const drawW = w - pad * 2;
    const drawH = h - pad * 2;
    const spanX = MAP_BOUNDS.maxX - MAP_BOUNDS.minX;
    const spanZ = MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ;
    return {
      pad,
      drawW,
      drawH,
      toCanvas: (wx, wz) => [
        pad + ((wx - MAP_BOUNDS.minX) / spanX) * drawW,
        pad + ((wz - MAP_BOUNDS.minZ) / spanZ) * drawH,
      ],
      toWorld: (cx, cy) => [
        MAP_BOUNDS.minX + clamp((cx - pad) / drawW, 0, 1) * spanX,
        MAP_BOUNDS.minZ + clamp((cy - pad) / drawH, 0, 1) * spanZ,
      ],
    };
  }

  renderWorldMap(canvas, state) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const tf = this.getWorldMapTransform(canvas);

    ctx.fillStyle = '#0d2642';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this.baseCanvas, 0, 0, this.texSize, this.texSize, tf.pad, tf.pad, tf.drawW, tf.drawH);

    // Subtle brass frame border
    ctx.strokeStyle = 'rgba(245, 201, 107, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tf.pad, tf.pad, tf.drawW, tf.drawH);

    // Region typography labels
    ctx.save();
    ctx.font = '700 11.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(8, 16, 28, 0.85)';
    ctx.shadowBlur = 5;
    for (const rl of REGION_LABELS) {
      const [rx, ry] = tf.toCanvas(rl.x, rl.z);
      ctx.fillStyle = rl.color;
      ctx.fillText(rl.name, rx, ry);
    }
    ctx.restore();

    // Raised Prism Light-Bridges, live converging Solstice Sky-Arcs, Thermal Rings & Sea Buoy Gates!
    if (state.transform) {
      // Glowing cyan-gold raised Prism Light-Bridges
      for (const br of state.transform.bridges) {
        if (br.rise < 0.3) continue;
        const [x0, y0] = tf.toCanvas(br.x0, br.z0);
        const [x1, y1] = tf.toCanvas(br.x1, br.z1);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(79, 245, 240, 0.45)';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = '#5cf7f2';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.strokeStyle = '#fff0a6';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      // Converging Solstice Sky-Arc energy conduits linking kindled beacons to Celestial Observatory
      for (const arc of state.transform.skyArcs) {
        const [x0, y0] = tf.toCanvas(arc.from[0], arc.from[2]);
        const [x1, y1] = tf.toCanvas(arc.to[0], arc.to[2]);
        const mx = 0.5 * (x0 + x1);
        const my = 0.5 * (y0 + y1) - 18;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 226, 118, 0.65)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.stroke();
        ctx.restore();
      }
      // Active golden Thermal Updraft Sky-Rings
      for (const tr of state.transform.thermalRings) {
        if (!tr.active) continue;
        const [tx, ty] = tf.toCanvas(tr.x, tr.z);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 214, 96, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(tx, ty, 5.2, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      // Sea Buoy Sprint Gates across Sapphire Bay
      for (const bg of state.transform.buoyGates) {
        const [bx, by] = tf.toCanvas(bg.x, bg.z);
        ctx.fillStyle = '#ff6b57';
        ctx.strokeStyle = '#fff2c2';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bx, by, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    // Active Route Path (crisp double-stroked dashed gold/cyan path)
    if (state.quest.route && state.quest.route.samples.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(12, 20, 32, 0.65)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      state.quest.route.samples.forEach((pt, idx) => {
        const [mx, my] = tf.toCanvas(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();

      ctx.strokeStyle = state.quest.customPin ? '#63f5ff' : '#ffd86b';
      ctx.lineWidth = 3.4;
      ctx.setLineDash([10, 6]);
      ctx.stroke();
      ctx.restore();
    }

    // Sun-Relics (glowing diamonds for uncollected, subtle gold dots for collected)
    for (const r of state.quest.relics) {
      const [rx, ry] = tf.toCanvas(r.x, r.z);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = r.collected ? 'rgba(245, 201, 107, 0.45)' : '#63f5ff';
      ctx.strokeStyle = '#0d1b2a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -4.5); ctx.lineTo(4, 0); ctx.lineTo(0, 4.5); ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Vehicle markers with crisp mini labels
    const [rvx, rvy] = tf.toCanvas(state.actors.rover.x, state.actors.rover.z);
    ctx.fillStyle = '#ff9d42';
    ctx.strokeStyle = '#121b28';
    ctx.lineWidth = 2;
    ctx.fillRect(rvx - 5.5, rvy - 5.5, 11, 11);
    ctx.strokeRect(rvx - 5.5, rvy - 5.5, 11, 11);

    const [skx, sky] = tf.toCanvas(state.actors.skiff.x, state.actors.skiff.z);
    ctx.fillStyle = '#4fe3d4';
    ctx.beginPath();
    ctx.moveTo(skx, sky - 7); ctx.lineTo(skx + 6.5, sky + 5); ctx.lineTo(skx - 6.5, sky + 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Landmarks + legible name plates
    for (const lm of LANDMARKS) {
      const [lx, ly] = tf.toCanvas(lm.x, lm.z);
      const b = state.quest.beacons.find((x) => x.id === lm.id);
      const tracked = state.quest.trackedLandmarkId === lm.id && !state.quest.customPin;
      this.drawLandmarkIcon(ctx, lx, ly, lm, b, tracked, 1.15);

      ctx.save();
      ctx.font = '700 11.5px ui-sans-serif, system-ui, sans-serif';
      const tw = ctx.measureText(lm.name).width;
      const labelY = ly + 17;
      ctx.fillStyle = 'rgba(12, 20, 32, 0.82)';
      ctx.beginPath();
      ctx.roundRect(lx - tw * 0.5 - 6, labelY - 8, tw + 12, 16, 4);
      ctx.fill();
      ctx.fillStyle = tracked ? '#ffe285' : '#f4f0e4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lm.name, lx, labelY);
      ctx.restore();
    }

    // Custom Waypoint Pin
    if (state.quest.customPin) {
      const [cx, cy] = tf.toCanvas(state.quest.customPin.x, state.quest.customPin.z);
      ctx.save();
      ctx.strokeStyle = '#63f5ff';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#63f5ff';
      ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Explorer arrow
    const [px, py] = tf.toCanvas(state.actors.player.x, state.actors.player.z);
    this.drawPlayerArrow(ctx, px, py, state.actors.player.yaw, 9.5);

    // Ornate Compass Rose in bottom-left ocean corner
    const crX = tf.pad + 44, crY = h - tf.pad - 44;
    ctx.save();
    ctx.translate(crX, crY);
    ctx.fillStyle = 'rgba(12, 20, 32, 0.72)';
    ctx.strokeStyle = 'rgba(245, 201, 107, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5c96b';
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(4.5, 0); ctx.lineTo(0, 4); ctx.lineTo(-4.5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9bb2c9';
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
    ctx.font = 'bold 10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe58f';
    ctx.fillText('N', 0, -20);
    ctx.fillText('S', 0, 25);
    ctx.fillText('W', -20, 3.5);
    ctx.fillText('E', 20, 3.5);
    ctx.restore();

    // Scale bar in bottom-right ocean corner
    const barW = (100 / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX)) * tf.drawW;
    const sbX = w - tf.pad - barW - 18, sbY = h - tf.pad - 20;
    ctx.fillStyle = 'rgba(12, 20, 32, 0.75)';
    ctx.fillRect(sbX - 8, sbY - 14, barW + 16, 22);
    ctx.strokeStyle = '#f5c96b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sbX, sbY); ctx.lineTo(sbX + barW, sbY);
    ctx.moveTo(sbX, sbY - 4); ctx.lineTo(sbX, sbY + 4);
    ctx.moveTo(sbX + barW, sbY - 4); ctx.lineTo(sbX + barW, sbY + 4);
    ctx.stroke();
    ctx.fillStyle = '#f5f0e2';
    ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('100 m', sbX + barW * 0.5, sbY - 6);
  }
}
