// Deterministic showcase scene staging (?scene=cover|rover|twilight|map) driven through real game state & physics.

import { stepActors } from './entities.js';
import { triggerBanner, updateQuests } from './quests.js';
import { surfaceHeightAt } from './terrain.js';
import { syncTransformations } from './transformation.js';

// Each scene stages a genuinely playable mid-expedition moment showcasing Solstice Reach v3's living world transformations.
export function applyScenePreset(sceneName, state, renderer) {
  if (!sceneName) return false;
  const { actors, quest, transform } = state;
  const emit = (...args) => renderer.emitParticle(...args);

  state.titleVisible = false;
  state.mapOpen = false;
  renderer.camera.override = null;

  if (sceneName === 'cover') {
    // Hero morning vista from Lantern Harbor headland overlooking the charming shuttered cottages, parked sculpted
    // Zephyr Rover, golden route chevrons, Sapphire Bay with curved-sail Tide Skiff & raised Prism Light-Bridge,
    // glowing Thermal Updraft Sky-Rings, soaring parabolic Solstice Sky-Arc, Sun-Arch Viaduct, Observatory & Lighthouse!
    state.timeOfDay = 0.37;
    state.elapsed = 3.2;

    // 2 beacons already kindled so parabolic golden Sky-Arcs sweep across the sky & Prism Bridge is raised!
    for (const id of ['windmill', 'viaduct']) {
      const b = quest.beacons.find((x) => x.id === id);
      if (b) { b.lit = true; b.litAnim = 1; quest.discoveredLandmarks.add(id); }
    }
    quest.totalBeaconsLit = 2;
    syncTransformations(transform, quest.beacons, true);

    actors.mode = 'foot';
    actors.player.x = -142.8;
    actors.player.z = 173.2;
    actors.player.y = surfaceHeightAt(-142.8, 173.2);
    actors.player.yaw = 0.68;
    actors.player.stridePhase = 0.8;
    actors.player.speed = 5.4;

    actors.rover.x = -134.8;
    actors.rover.z = 171.6;
    actors.rover.y = surfaceHeightAt(-134.8, 171.6);
    actors.rover.yaw = 0.92;
    actors.rover.pitch = -0.02;
    actors.rover.roll = 0.0;

    actors.skiff.x = -34;
    actors.skiff.z = 136;
    actors.skiff.yaw = 1.05;
    actors.skiff.speed = 14;

    quest.relics.slice(0, 5).forEach((r) => { r.collected = true; });
    quest.totalRelics = 5;
    quest.trackedLandmarkId = 'lighthouse';
    quest.customPin = null;

    for (let i = 0; i < 45; i++) renderer.updateParticles(1 / 20);
    updateQuests(quest, actors, 0.016, null, null, transform);
    quest.banner = null;

    renderer.camera.override = {
      pos: [-147.6, actors.player.y + 5.6, 182.8],
      target: [-94, actors.player.y + 1.2, 114],
    };
    renderer.camera.yaw = Math.atan2(53.6, -68.8);
    return true;
  }

  if (sceneName === 'rover') {
    // High-speed action shot: Sculpted Zephyr Rover racing across the NEWLY RAISED Glowing Prism Light-Bridge
    // straight over turquoise Sapphire Bay with billowing golden boost sparks, leaping dolphins & gliding manta rays
    // beside the bridge, curved-sail Tide Skiff & Sea Buoys in bay, heading toward Seagull Isle & Solstice Lighthouse!
    state.timeOfDay = 0.43;
    state.elapsed = 1.65; // Timed right as Sapphire Bay dolphins leap cleanly above the turquoise waves!

    for (const id of ['windmill', 'lighthouse']) {
      const b = quest.beacons.find((x) => x.id === id);
      if (b) { b.lit = true; b.litAnim = 1; quest.discoveredLandmarks.add(id); }
    }
    quest.totalBeaconsLit = 2;
    syncTransformations(transform, quest.beacons, true);

    const br = transform.bridges[0]; // Sapphire Prism Causeway (-48, 164) -> (42, 204)
    const bridgeYaw = Math.atan2(br.x1 - br.x0, br.z1 - br.z0);
    const startU = 0.3;
    actors.mode = 'rover';
    actors.rover.x = br.x0 + (br.x1 - br.x0) * startU;
    actors.rover.z = br.z0 + (br.z1 - br.z0) * startU;
    actors.rover.y = surfaceHeightAt(actors.rover.x, actors.rover.z);
    actors.rover.yaw = bridgeYaw;
    actors.rover.speed = 34;
    actors.rover.boost = 82;
    actors.rover.boosting = true;

    actors.skiff.x = 24;
    actors.skiff.z = 166;
    actors.skiff.yaw = 1.65;
    actors.skiff.speed = 20;

    quest.relics.slice(0, 8).forEach((r) => { r.collected = true; });
    quest.totalRelics = 8;
    quest.trackedLandmarkId = 'viaduct';
    quest.customPin = null;

    const driveInput = { forward: true, backward: false, left: false, right: false, sprint: true, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 20; i++) {
      stepActors(actors, driveInput, actors.rover.yaw, 1 / 60, emit);
      renderer.updateParticles(1 / 60);
    }
    updateQuests(quest, actors, 0.016, null, null, transform);
    triggerBanner(quest, 'PRISM CAUSEWAY RAISED · SAPPHIRE BAY', 'ZEPHYR ROVER CROSSING', 4.0);

    // Clean unobstructed elevated chase angle centered over the glowing cyan-and-gold Prism Light-Bridge,
    // framing Rover + glowing bridge + leaping dolphins + curved-sail Tide Skiff + Seagull Isle sea-arch!
    const fx = Math.sin(bridgeYaw), fz = Math.cos(bridgeYaw);
    const rx = Math.cos(bridgeYaw), rz = -Math.sin(bridgeYaw);
    const camX = actors.rover.x - fx * 12.2 - rx * 1.4;
    const camZ = actors.rover.z - fz * 12.2 - rz * 1.4;
    const camY = actors.rover.y + 5.8;
    renderer.camera.override = {
      pos: [camX, camY, camZ],
      target: [actors.rover.x + fx * 38 - rx * 3.5, actors.rover.y + 2.6, actors.rover.z + fz * 38 - rz * 3.5],
    };
    renderer.camera.yaw = Math.atan2((actors.rover.x + fx * 38 - rx * 3.5) - camX, (actors.rover.z + fz * 38 - rz * 3.5) - camZ);
    return true;
  }

  if (sceneName === 'twilight') {
    // Unforgettable Aurora-Sunset Wind-Glider flight! Traveler soaring on the swept crimson-and-gold Wind-Glider
    // bursting straight through a glowing Golden Thermal Updraft Ring with silky luminous wingtip contrail ribbons,
    // overlooking the curved-sail Tide Skiff & glowing Sea Buoys below, Sun-Arch Viaduct + Cascading Waterfall,
    // Solstice Lighthouse's silky volumetric Fresnel beam, converging Solstice Sky-Arcs, and Aurora Borealis curtains!
    state.timeOfDay = 0.752;
    state.elapsed = 4.6;

    for (const id of ['windmill', 'viaduct', 'lighthouse']) {
      const b = quest.beacons.find((x) => x.id === id);
      if (b) { b.lit = true; b.litAnim = 1; quest.discoveredLandmarks.add(id); }
    }
    quest.totalBeaconsLit = 3;
    syncTransformations(transform, quest.beacons, true);
    transform.thermalCombo = 3;
    transform.thermalComboTimer = 8.0;

    // Position gliding Traveler soaring straight toward the open face of Golden Thermal Ring tr12 (29, 39, 144)!
    actors.mode = 'foot';
    actors.player.x = 18.5;
    actors.player.y = 37.8;
    actors.player.z = 156.5;
    actors.player.yaw = 2.42; // Flying NNE (+X, -Z) straight through the open circular Thermal Ring
    actors.player.grounded = false;
    actors.player.gliding = true;
    actors.player.glideBoost = 2.4;
    actors.player.speed = 32.0;
    actors.player.stamina = 92;

    // Curved-sail Tide Skiff cutting foaming V-wakes through glowing Sea Buoy Gates directly below!
    actors.skiff.x = 16;
    actors.skiff.z = 114;
    actors.skiff.y = 0.12;
    actors.skiff.yaw = 1.95;
    actors.skiff.speed = 24;

    actors.rover.x = 136;
    actors.rover.z = 60;
    actors.rover.y = surfaceHeightAt(136, 60);

    quest.relics.slice(0, 12).forEach((r) => { r.collected = true; });
    quest.totalRelics = 12;
    quest.trackedLandmarkId = 'sundial';
    quest.customPin = null;

    // Seed glowing wingtip boost sparkles & waterfall mist
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      emit(29 + Math.cos(a) * 5.2, 39 + Math.sin(a) * 5.2, 144, Math.cos(a) * 2.0, 1.2, Math.sin(a) * 2.0, [1.0, 0.9, 0.45], 0.48, 0.9, true);
    }
    for (let i = 0; i < 12; i++) renderer.updateParticles(1 / 30);
    updateQuests(quest, actors, 0.016, null, null, transform);
    triggerBanner(quest, 'THERMAL UPDRAFT CHAIN ×3 · AURORA SUNSET', 'WIND-GLIDER SURGE', 4.5);

    // Heroic aerial chase angle behind the gliding Traveler looking straight THROUGH the open golden Thermal Ring
    // toward Solstice Lighthouse's volumetric beam, Sun-Arch Viaduct + waterfall, Tide Skiff below & Aurora sky!
    const camX = actors.player.x - 8.4;
    const camY = actors.player.y + 3.8;
    const camZ = actors.player.z + 10.8;
    renderer.camera.override = {
      pos: [camX, camY, camZ],
      target: [88.0, 34.5, 42.0],
    };
    renderer.camera.yaw = Math.atan2(88.0 - camX, 42.0 - camZ);
    return true;
  }

  if (sceneName === 'map') {
    // Full Interactive Topographic Expedition Atlas showing 4/5 kindled beacons, BOTH raised Prism Light-Bridges,
    // converging golden Solstice Sky-Arc network, Thermal Ring chains, Sea Buoy Gates, 24 Sunshards & active route!
    state.timeOfDay = 0.38;
    for (const id of ['lighthouse', 'windmill', 'viaduct', 'sundial']) {
      const b = quest.beacons.find((x) => x.id === id);
      if (b) { b.lit = true; b.litAnim = 1; }
      quest.discoveredLandmarks.add(id);
    }
    quest.discoveredLandmarks.add('harbor');
    quest.totalBeaconsLit = 4;
    syncTransformations(transform, quest.beacons, true);

    actors.mode = 'foot';
    actors.player.x = 22;
    actors.player.z = -18;
    actors.player.y = surfaceHeightAt(22, -18);
    actors.player.yaw = -0.35;

    actors.rover.x = -8;
    actors.rover.z = 182;
    actors.rover.y = surfaceHeightAt(-8, 182);

    actors.skiff.x = 62;
    actors.skiff.z = 152;

    quest.relics.slice(0, 14).forEach((r) => { r.collected = true; });
    quest.totalRelics = 14;
    quest.trackedLandmarkId = 'observatory';
    quest.customPin = null;
    updateQuests(quest, actors, 0.016, null, null, transform);
    quest.banner = null;
    state.mapOpen = true;

    renderer.camera.override = {
      pos: [6, 36, 12],
      target: [-22, 52, -242],
    };
    return true;
  }

  return false;
}
