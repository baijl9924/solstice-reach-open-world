// Solstice Reach entry bootstrap: initializes terrain, landmarks, foliage, actors, renderer, audio, HUD, and game loop.

import { LANDMARKS, WORLD } from './config.js';
import { buildTerrainGeometry, buildWaterGeometry, registerTransformQuery, surfaceHeightAt } from './terrain.js';
import {
  createTransformState,
  prismBridgeHeightAt,
  syncTransformations,
  updateTransformations,
} from './transformation.js';
import { createWildlife } from './wildlife.js';
import { buildAllLandmarks } from './landmarks.js';
import {
  createInitialActors,
  createRoverMeshes,
  createSkiffMesh,
  createTravelerMeshes,
  stepActors,
} from './entities.js';
import { createQuestState, igniteBeacon, triggerBanner, updateQuests } from './quests.js';
import { CartographyMap } from './cartography.js';
import { buildFoliageSets } from './foliage.js';
import { HudController } from './hud.js';
import { SoundEngine } from './audio.js';
import { InputController } from './input.js';
import { WorldRenderer } from './renderer.js';
import { applyScenePreset } from './scenes.js';

function boot() {
  const canvas = document.getElementById('viewport');

  // Build deterministic 3D world geometry once at load (zero network requests)
  const terrain = buildTerrainGeometry();
  const water = buildWaterGeometry();
  const landmarks = buildAllLandmarks();
  const foliage = buildFoliageSets();
  const wildlife = createWildlife(WORLD.seed + 31);
  const transform = createTransformState();
  registerTransformQuery((x, z) => prismBridgeHeightAt(transform, x, z));
  const traveler = createTravelerMeshes();
  const rover = createRoverMeshes();
  const skiff = createSkiffMesh();

  const renderer = new WorldRenderer(canvas, {
    terrain,
    water,
    landmarks,
    foliage,
    wildlife,
    prismBridges: transform.bridges,
    traveler,
    rover,
    skiff,
  });

  const cartography = new CartographyMap();
  const audio = new SoundEngine();
  const actors = createInitialActors();
  const quest = createQuestState(landmarks.beacons);

  const state = {
    actors,
    quest,
    transform,
    timeOfDay: 0.365, // Crisp Morning Gold start
    timeSpeed: 0.0022,
    mapOpen: false,
    titleVisible: true,
    elapsed: 0,
  };
  syncTransformations(state.transform, state.quest.beacons, true);

  const emitParticle = (...args) => renderer.emitParticle(...args);

  function dismissTitle() {
    state.titleVisible = false;
    renderer.camera.override = null;
    audio.unlock();
  }

  function handleInteract() {
    if (state.mapOpen) return;
    if (state.titleVisible) dismissTitle();
    audio.unlock();
    const prompt = state.quest.activePrompt;
    if (!prompt) return;

    const act = prompt.action;
    if (act.type === 'beacon') {
      igniteBeacon(state.quest, act.beacon, emitParticle, audio, state.transform);
    } else if (act.type === 'boardRover') {
      state.actors.mode = 'rover';
      triggerBanner(state.quest, 'VEHICLE BOARDED', 'ZEPHYR ROVER', 2.0);
    } else if (act.type === 'boardSkiff') {
      state.actors.mode = 'skiff';
      triggerBanner(state.quest, 'VESSEL LAUNCHED', 'TIDE SKIFF', 2.0);
    } else if (act.type === 'dismount') {
      const prevMode = state.actors.mode;
      state.actors.mode = 'foot';
      const v = prevMode === 'rover' ? state.actors.rover : state.actors.skiff;
      const sideX = Math.cos(v.yaw) * 3.2;
      const sideZ = -Math.sin(v.yaw) * 3.2;
      state.actors.player.x = v.x + sideX;
      state.actors.player.z = v.z + sideZ;
      state.actors.player.y = Math.max(0.2, surfaceHeightAt(state.actors.player.x, state.actors.player.z));
      state.actors.player.vx = 0;
      state.actors.player.vy = 0;
      state.actors.player.vz = 0;
      state.actors.player.grounded = true;
    }
  }

  function handleToggleMap(forceState) {
    if (state.titleVisible) dismissTitle();
    state.mapOpen = typeof forceState === 'boolean' ? forceState : !state.mapOpen;
  }

  function handleCycleTime() {
    const stops = [0.27, 0.37, 0.52, 0.745, 0.84];
    const next = stops.find((t) => t > state.timeOfDay + 0.03) ?? stops[0];
    state.timeOfDay = next;
  }

  function handleSummonRover() {
    if (state.actors.mode !== 'foot') return;
    const p = state.actors.player;
    const rx = p.x + Math.sin(p.yaw) * 6.5;
    const rz = p.z + Math.cos(p.yaw) * 6.5;
    const ry = surfaceHeightAt(rx, rz);
    if (ry < 0.2) {
      triggerBanner(state.quest, 'CANNOT SUMMON OVER DEEP WATER', 'MOVE TO SOLID GROUND', 2.2);
      return;
    }
    state.actors.rover.x = rx;
    state.actors.rover.z = rz;
    state.actors.rover.y = ry;
    state.actors.rover.yaw = p.yaw;
    state.actors.rover.speed = 0;
    triggerBanner(state.quest, 'VEHICLE ARRIVED', 'ZEPHYR ROVER SUMMONED', 2.0);
  }

  function handleFastTravel() {
    const targetId = state.quest.trackedLandmarkId;
    const lm = LANDMARKS.find((l) => l.id === targetId);
    if (!lm) return;
    const b = state.quest.beacons.find((x) => x.id === lm.id);
    if (lm.beacon && (!b || !b.lit)) {
      triggerBanner(state.quest, 'FAST TRAVEL LOCKED', `KINDLE ${lm.name.toUpperCase()} FIRST`, 2.4);
      return;
    }
    state.actors.mode = 'foot';
    state.actors.player.x = lm.x + 8;
    state.actors.player.z = lm.z + 10;
    state.actors.player.y = surfaceHeightAt(state.actors.player.x, state.actors.player.z);
    state.actors.rover.x = lm.x + 14;
    state.actors.rover.z = lm.z + 12;
    state.actors.rover.y = surfaceHeightAt(state.actors.rover.x, state.actors.rover.z);
    state.mapOpen = false;
    triggerBanner(state.quest, 'FAST TRAVELLED TO', lm.name.toUpperCase(), 2.6);
  }

  const hud = new HudController(cartography, {
    toggleMap: (v) => handleToggleMap(v),
    dismissTitle,
    clearPin: () => {
      state.quest.customPin = null;
      hud.lastSidebarSignature = '';
    },
    setCustomPin: (wx, wz) => {
      state.quest.customPin = { x: wx, z: wz, label: 'Custom Waypoint' };
      hud.lastSidebarSignature = '';
      updateQuests(state.quest, state.actors, 0.016, null, null);
    },
    trackLandmark: (id) => {
      state.quest.customPin = null;
      state.quest.trackedLandmarkId = id;
      hud.lastSidebarSignature = '';
      updateQuests(state.quest, state.actors, 0.016, null, null);
    },
    fastTravel: handleFastTravel,
  });

  const input = new InputController(canvas, {
    onInteract: handleInteract,
    onToggleMap: () => handleToggleMap(),
    onEscape: () => {
      if (state.mapOpen) state.mapOpen = false;
    },
    onCycleTime: handleCycleTime,
    onSummonRover: handleSummonRover,
    onFastTravel: handleFastTravel,
    onAnyActivity: () => {
      if (state.titleVisible) dismissTitle();
      audio.unlock();
    },
  });

  // Check optional showcase query (?scene=cover|rover|twilight|map) for deterministic playtesting & screenshots
  const params = new URLSearchParams(window.location.search);
  const sceneParam = params.get('scene');
  const isStagedScene = applyScenePreset(sceneParam, state, renderer);

  // Initial quest & camera alignment
  updateQuests(state.quest, state.actors, 0.016, null, null);
  if (!isStagedScene) {
    renderer.camera.yaw = 0.56;
    renderer.camera.pitch = 0.22;
    renderer.camera.pos = [-147, state.actors.player.y + 6.0, 180];
    renderer.camera.target = [-108, state.actors.player.y + 3.2, 128];
  }

  // Expose lightweight debug handle for automated verification
  window.__solstice = { state, renderer, hud, applyScene: (name) => applyScenePreset(name, state, renderer) };

  let lastTs = performance.now();
  let accum = 0;

  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!state.mapOpen) {
      state.elapsed += dt;
      if (!isStagedScene) {
        state.timeOfDay = (state.timeOfDay + state.timeSpeed * dt) % 1;
      }

      const snap = input.sample();
      if (!state.titleVisible && !isStagedScene) {
        accum += dt;
        while (accum >= WORLD.fixedStep) {
          stepActors(state.actors, snap, renderer.camera.yaw, WORLD.fixedStep, emitParticle);
          updateTransformations(state.transform, state.quest.beacons, WORLD.fixedStep);
          updateQuests(state.quest, state.actors, WORLD.fixedStep, emitParticle, audio, state.transform);
          renderer.updateParticles(WORLD.fixedStep);
          accum -= WORLD.fixedStep;
        }
        renderer.updateCamera(state.actors, dt, { x: snap.mouseX, y: snap.mouseY });
        audio.update(state.actors, state.quest.currentRegion, dt);
      } else {
        renderer.updateCamera(state.actors, dt, { x: 0, y: 0 });
      }
    }

    renderer.render(state, state.elapsed);
    hud.update(state, renderer.camera.yaw);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot();
