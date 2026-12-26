// HUD controller: horizon compass strip, quest tracker, region banner, speed/stamina gauge, and map sidebar.

import { LANDMARKS } from './config.js';
import { clamp, wrapAngle } from './math.js';
import { getActiveTarget } from './quests.js';
import { sampleAtmosphere } from './renderer.js';

const CARDINALS = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE', major: false },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE', major: false },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW', major: false },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW', major: false },
];

function formatClock(t) {
  const hrs = Math.floor(((t % 1) + 1) % 1 * 24);
  const mins = Math.floor(((((t % 1) + 1) % 1 * 24) - hrs) * 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function compassDirection(dx, dz) {
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export class HudController {
  constructor(cartography, callbacks) {
    this.cartography = cartography;
    this.callbacks = callbacks;
    this.el = {
      regionName: document.getElementById('region-name'),
      clockPill: document.getElementById('clock-pill'),
      questHeading: document.getElementById('quest-heading'),
      beaconCount: document.getElementById('beacon-count'),
      questDetail: document.getElementById('quest-detail'),
      relicCounter: document.getElementById('relic-counter'),
      modeChip: document.getElementById('mode-chip'),
      distanceChip: document.getElementById('distance-chip'),
      compassCanvas: document.getElementById('compass-canvas'),
      compassLabel: document.getElementById('compass-target-label'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      minimapWrap: document.getElementById('minimap-wrap'),
      coordsLabel: document.getElementById('coords-label'),
      bannerToast: document.getElementById('banner-toast'),
      bannerSub: document.getElementById('banner-sub'),
      bannerMain: document.getElementById('banner-main'),
      interactPrompt: document.getElementById('interact-prompt'),
      interactKey: document.getElementById('interact-key'),
      interactText: document.getElementById('interact-text'),
      speedValue: document.getElementById('speed-value'),
      energyBar: document.getElementById('energy-bar'),
      energyLabel: document.getElementById('energy-label'),
      mapOverlay: document.getElementById('map-overlay'),
      worldMapCanvas: document.getElementById('worldmap-canvas'),
      mapBeaconsStat: document.getElementById('map-beacons-stat'),
      mapRelicsStat: document.getElementById('map-relics-stat'),
      mapRegionsStat: document.getElementById('map-regions-stat'),
      mapRouteInfo: document.getElementById('map-route-info'),
      mapLandmarkList: document.getElementById('map-landmark-list'),
      mapCloseBtn: document.getElementById('map-close-btn'),
      mapClearPin: document.getElementById('map-clear-pin'),
      mapFastTravel: document.getElementById('map-fast-travel'),
      titleOverlay: document.getElementById('title-overlay'),
      startBtn: document.getElementById('start-btn'),
    };

    this.el.minimapWrap.addEventListener('click', () => this.callbacks.toggleMap());
    this.el.mapCloseBtn.addEventListener('click', () => this.callbacks.toggleMap(false));
    this.el.mapClearPin.addEventListener('click', () => this.callbacks.clearPin());
    this.el.mapFastTravel.addEventListener('click', () => this.callbacks.fastTravel());
    this.el.startBtn.addEventListener('click', () => this.callbacks.dismissTitle());

    this.el.worldMapCanvas.addEventListener('click', (e) => {
      const rect = this.el.worldMapCanvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * this.el.worldMapCanvas.width;
      const cy = ((e.clientY - rect.top) / rect.height) * this.el.worldMapCanvas.height;
      const tf = this.cartography.getWorldMapTransform(this.el.worldMapCanvas);
      const [wx, wz] = tf.toWorld(cx, cy);
      this.callbacks.setCustomPin(wx, wz);
    });
    this.el.worldMapCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.callbacks.clearPin();
    });

    this.lastSidebarSignature = '';
  }

  renderCompass(state, camYaw) {
    const canvas = this.el.compassCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Camera azimuth in radians: North (-Z) is 0, East (+X) is +PI/2, South (+Z) is PI, West (-X) is -PI/2.
    const camAz = Math.atan2(Math.sin(camYaw), -Math.cos(camYaw));
    const fovSpan = Math.PI * 0.85;
    const toX = (az) => w * 0.5 + (wrapAngle(az - camAz) / fovSpan) * w;

    // Fine degree tick marks
    ctx.strokeStyle = 'rgba(244, 224, 180, 0.28)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg < 360; deg += 15) {
      const x = toX((deg * Math.PI) / 180);
      if (x < 10 || x > w - 10) continue;
      const tall = deg % 45 === 0 ? 11 : 6;
      ctx.beginPath();
      ctx.moveTo(x, h - 2);
      ctx.lineTo(x, h - 2 - tall);
      ctx.stroke();
    }

    // Cardinal labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of CARDINALS) {
      const x = toX((c.deg * Math.PI) / 180);
      if (x < 14 || x > w - 14) continue;
      ctx.font = c.major ? '800 13px ui-sans-serif, system-ui, sans-serif' : '600 10.5px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = c.label === 'N' ? '#ff9d42' : c.major ? '#fff7e4' : 'rgba(215, 226, 236, 0.72)';
      ctx.fillText(c.label, x, 16);
    }

    // Landmark beacons & active target diamond
    const px = state.actors.player.x;
    const pz = state.actors.player.z;
    const target = getActiveTarget(state.quest);

    for (const lm of LANDMARKS) {
      if (!lm.beacon) continue;
      const az = Math.atan2(lm.x - px, -(lm.z - pz));
      const x = toX(az);
      if (x < 12 || x > w - 12) continue;
      const b = state.quest.beacons.find((item) => item.id === lm.id);
      const isActive = !target.isCustom && target.landmarkId === lm.id;
      ctx.save();
      ctx.translate(x, 31);
      ctx.fillStyle = b && b.lit ? '#4fe3d4' : isActive ? '#ffe074' : '#ff8642';
      ctx.strokeStyle = '#0f1824';
      ctx.lineWidth = 1.6;
      const sz = isActive ? 6.5 : 4.6;
      ctx.beginPath();
      ctx.moveTo(0, -sz); ctx.lineTo(sz, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (target.isCustom) {
      const az = Math.atan2(target.x - px, -(target.z - pz));
      const x = clamp(toX(az), 14, w - 14);
      ctx.fillStyle = '#63f5ff';
      ctx.beginPath(); ctx.arc(x, 31, 5.5, 0, Math.PI * 2); ctx.fill();
    }

    // Center heading chevron
    ctx.fillStyle = '#f5c96b';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 1); ctx.lineTo(w * 0.5 + 5, 7); ctx.lineTo(w * 0.5 - 5, 7);
    ctx.closePath();
    ctx.fill();

    const dist = Math.round(Math.hypot(target.x - px, target.z - pz));
    const dir = compassDirection(target.x - px, target.z - pz);
    this.el.compassLabel.textContent = `${target.name.toUpperCase()} · ${dist}m ${dir}`;
  }

  updateMapSidebar(state) {
    const bridgesLit = state.transform ? state.transform.bridges.filter((b) => b.unlocked).length : 0;
    const sig = `${state.quest.totalBeaconsLit}:${state.quest.totalRelics}:${bridgesLit}:${state.quest.trackedLandmarkId}:${state.quest.customPin ? 1 : 0}`;
    if (sig === this.lastSidebarSignature) return;
    this.lastSidebarSignature = sig;

    const target = getActiveTarget(state.quest);
    const routeLen = state.quest.route ? Math.round(state.quest.route.totalLength) : 0;
    this.el.mapBeaconsStat.textContent = `Beacons ${state.quest.totalBeaconsLit} / ${state.quest.beacons.length}`;
    this.el.mapRelicsStat.textContent = `Sunshards ${state.quest.totalRelics} / ${state.quest.relics.length}`;
    this.el.mapRegionsStat.textContent = `Prism Bridges ${bridgesLit} / ${state.transform ? state.transform.bridges.length : 2}`;
    this.el.mapRouteInfo.textContent = `Plotted road & coastal route to ${target.name} (${routeLen}m). Kindled beacons raise Prism Bridges & Sky-Arcs.`;

    this.el.mapLandmarkList.innerHTML = '';
    for (const lm of LANDMARKS) {
      const b = state.quest.beacons.find((x) => x.id === lm.id);
      const li = document.createElement('li');
      const isTracked = !state.quest.customPin && state.quest.trackedLandmarkId === lm.id;
      li.className = `landmark-item${isTracked ? ' active' : ''}`;
      const statusCls = !lm.beacon ? 'hub' : b && b.lit ? 'lit' : 'unlit';
      const statusTxt = !lm.beacon ? 'HARBOR HUB' : b && b.lit ? 'KINDLED' : 'UNLIT';
      li.innerHTML = `
        <div>
          <div class="lm-name">${lm.name}</div>
          <div class="lm-meta">${lm.region}</div>
        </div>
        <span class="lm-status ${statusCls}">${statusTxt}</span>
      `;
      li.addEventListener('click', () => this.callbacks.trackLandmark(lm.id));
      this.el.mapLandmarkList.appendChild(li);
    }
  }

  update(state, camYaw) {
    const atm = sampleAtmosphere(state.timeOfDay, state.transform ? state.transform.awakening : 0);
    const px = state.actors.player.x;
    const pz = state.actors.player.z;
    const target = getActiveTarget(state.quest);
    const routeDist = state.quest.route ? Math.round(state.quest.route.totalLength) : Math.round(Math.hypot(target.x - px, target.z - pz));
    const dir = compassDirection(target.x - px, target.z - pz);

    this.el.regionName.textContent = state.quest.currentRegion.toUpperCase();
    this.el.clockPill.textContent = `${formatClock(state.timeOfDay)} · ${atm.label}`;
    this.el.beaconCount.textContent = `${state.quest.totalBeaconsLit} / ${state.quest.beacons.length}`;
    this.el.questHeading.textContent = state.quest.allComplete ? 'Solstice Awakening Restored' : 'Rekindle the Solstice Beacons';
    this.el.questDetail.textContent = state.quest.customPin
      ? `Following custom map pin · ${routeDist}m ${dir}`
      : state.quest.allComplete
        ? 'All Prism Bridges & Sky-Arcs active. Soar Thermal Rings & collect 24 Sunshards.'
        : `Follow the route to ${target.name} · ${routeDist}m ${dir}`;

    this.el.relicCounter.textContent = `✦ Shards ${state.quest.totalRelics} / ${state.quest.relics.length}`;
    this.el.distanceChip.textContent = `Route ${routeDist}m`;

    const mode = state.actors.mode;
    const gliding = mode === 'foot' && state.actors.player.gliding;
    this.el.modeChip.className = `stat-chip ${mode === 'rover' ? 'mode-rover' : mode === 'skiff' ? 'mode-skiff' : gliding ? 'mode-glide' : 'mode-foot'}`;
    this.el.modeChip.textContent = mode === 'rover' ? 'Zephyr Rover' : mode === 'skiff' ? 'Tide Skiff' : gliding ? 'Wind-Gliding' : 'On Foot';

    // Telemetry speedometer & boost/stamina bar
    const kmh = Math.round(state.actors.player.speed * 2.6);
    this.el.speedValue.textContent = String(kmh);
    const energyPct = mode === 'rover' ? state.actors.rover.boost : mode === 'skiff' ? state.actors.skiff.boost : state.actors.player.stamina;
    this.el.energyBar.style.width = `${clamp(energyPct, 0, 100)}%`;
    this.el.energyLabel.textContent = mode === 'rover' ? 'ROVER BOOST' : mode === 'skiff' ? 'SAIL GUST' : 'WIND STAMINA';

    // Coordinates
    const ew = px >= 0 ? `${Math.round(px)}E` : `${Math.round(-px)}W`;
    const ns = pz >= 0 ? `${Math.round(pz)}S` : `${Math.round(-pz)}N`;
    this.el.coordsLabel.textContent = `${ew} · ${ns}`;

    // Region / beacon banner
    if (state.quest.banner) {
      this.el.bannerToast.classList.remove('hidden');
      this.el.bannerSub.textContent = state.quest.banner.sub;
      this.el.bannerMain.textContent = state.quest.banner.main;
    } else {
      this.el.bannerToast.classList.add('hidden');
    }

    // Contextual interaction prompt
    if (state.quest.activePrompt && !state.mapOpen && !state.titleVisible) {
      this.el.interactPrompt.classList.remove('hidden');
      this.el.interactKey.textContent = state.quest.activePrompt.key;
      this.el.interactText.textContent = state.quest.activePrompt.text;
    } else {
      this.el.interactPrompt.classList.add('hidden');
    }

    // Title overlay visibility
    this.el.titleOverlay.classList.toggle('hidden', !state.titleVisible);

    // Compass & Minimap
    this.renderCompass(state, camYaw);
    this.cartography.renderMinimap(this.el.minimapCanvas, state, camYaw);

    // Interactive Full World Map
    this.el.mapOverlay.classList.toggle('hidden', !state.mapOpen);
    if (state.mapOpen) {
      this.cartography.renderWorldMap(this.el.worldMapCanvas, state);
      this.updateMapSidebar(state);
    }
  }
}
