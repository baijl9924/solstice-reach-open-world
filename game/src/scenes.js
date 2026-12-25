// Deterministic showcase scene staging (?scene=cover|rover|twilight|map) driven through real game state & physics.

import { stepActors } from './entities.js';
import { igniteBeacon, triggerBanner, updateQuests } from './quests.js';
import { surfaceHeightAt } from './terrain.js';

// Each scene puts the world in a genuinely playable mid-expedition moment so screenshots are 100% authentic live renders.
export function applyScenePreset(sceneName, state, renderer) {
  if (!sceneName) return false;
  const { actors, quest } = state;
  const emit = (...args) => renderer.emitParticle(...args);

  state.titleVisible = false;
  state.mapOpen = false;
  renderer.camera.override = null;

  if (sceneName === 'cover') {
    // Hero morning vista from Lantern Harbor ridge overlooking the village, parked Zephyr Rover,
    // glowing golden route chevrons, Sapphire Bay with Tide Skiff, Sun-Arch Viaduct, Windmill Citadel,
    // Solstice Lighthouse, and Celestial Observatory on the sunlit horizon!
    state.timeOfDay = 0.37;
    actors.mode = 'foot';
    actors.player.x = -142.8;
    actors.player.z = 173.2;
    actors.player.y = surfaceHeightAt(-142.8, 173.2);
    actors.player.yaw = 0.68;
    actors.player.stridePhase = 0.8;
    actors.player.speed = 5.4;

    // Park the sculpted Zephyr Rover cleanly on the right crest of the overlook road,
    // completely separated from the Lantern Harbor cottage roofs below so its silhouette pops!
    actors.rover.x = -134.8;
    actors.rover.z = 171.6;
    actors.rover.y = surfaceHeightAt(-134.8, 171.6);
    actors.rover.yaw = 0.92;
    actors.rover.pitch = -0.02;
    actors.rover.roll = 0.0;

    actors.skiff.x = -34;
    actors.skiff.z = 136;
    actors.skiff.yaw = 1.05;

    // 1 beacon already kindled (Windmill Citadel) so distant golden light beam rises on horizon!
    const wm = quest.beacons.find((b) => b.id === 'windmill');
    if (wm) {
      wm.lit = true;
      wm.litAnim = 1;
      quest.totalBeaconsLit = 1;
      quest.discoveredLandmarks.add('windmill');
    }
    quest.relics[0].collected = true;
    quest.relics[6].collected = true;
    quest.totalRelics = 2;
    quest.trackedLandmarkId = 'lighthouse';
    quest.customPin = null;

    // Warm up gentle cottage chimney smoke puffs & waterfall mist
    for (let i = 0; i < 45; i++) renderer.updateParticles(1 / 20);
    updateQuests(quest, actors, 0.016, null, null);
    quest.banner = null;

    // Elevated hero framing: Traveler cleanly separated on lower-left, sculpted Zephyr Rover on lower-right
    // against emerald hills & sparkling bay, Harbor cottages + Tide Skiff below, all iconic landmarks across horizon!
    renderer.camera.override = {
      pos: [-147.6, actors.player.y + 5.6, 182.8],
      target: [-94, actors.player.y + 0.6, 114],
    };
    renderer.camera.yaw = Math.atan2(53.6, -68.8);
    return true;
  }

  if (sceneName === 'rover') {
    // High-speed driving shot: Zephyr Rover tearing West across flagged Sun-Arch Viaduct over Azure Gorge
    // with sculpted alloy wheels, billowing dust & boost trails, cascading canyon waterfall, and Windmill Citadel!
    state.timeOfDay = 0.44;
    actors.mode = 'rover';
    actors.rover.x = 66;
    actors.rover.z = -18;
    actors.rover.y = surfaceHeightAt(66, -18);
    actors.rover.yaw = -Math.PI * 0.5;
    actors.rover.speed = 36;
    actors.rover.boost = 78;
    actors.rover.boosting = true;

    const lh = quest.beacons.find((b) => b.id === 'lighthouse');
    if (lh) {
      lh.lit = true;
      lh.litAnim = 1;
      quest.totalBeaconsLit = 1;
      quest.discoveredLandmarks.add('lighthouse');
    }
    quest.relics.slice(0, 5).forEach((r) => { r.collected = true; });
    quest.totalRelics = 5;
    quest.trackedLandmarkId = 'windmill';
    quest.customPin = null;

    const driveInput = { forward: true, backward: false, left: false, right: false, sprint: true, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 24; i++) {
      stepActors(actors, driveInput, actors.rover.yaw, 1 / 60, emit);
      renderer.updateParticles(1 / 60);
    }
    updateQuests(quest, actors, 0.016, null, null);
    quest.banner = null;

    // Elevated dynamic three-quarter action shot showcasing sculpted Rover + dust/boost trail, flagged Viaduct arches,
    // cascading foaming Azure Gorge waterfall & stepped canyon cliffs on right, and Windmill Citadel turning ahead!
    renderer.camera.override = {
      pos: [actors.rover.x + 13.8, actors.rover.y + 6.4, actors.rover.z + 9.8],
      target: [actors.rover.x - 40, actors.rover.y + 3.6, actors.rover.z - 8.0],
    };
    renderer.camera.yaw = Math.atan2(-53.8, -17.8);
    return true;
  }

  if (sceneName === 'twilight') {
    // Golden Sunset voyage across wide-open Sapphire Bay aboard the curved-sail Tide Skiff, cutting tapered
    // white foam V-wakes across shimmering sunset reflections toward Solstice Lighthouse's soft volumetric beam!
    state.timeOfDay = 0.742;
    actors.mode = 'skiff';
    actors.skiff.x = -6;
    actors.skiff.z = 166;
    actors.skiff.y = 0.12;
    actors.skiff.yaw = 1.88; // Dynamic three-quarter sailing tack across open Sapphire Bay
    actors.skiff.speed = 24;
    actors.skiff.boost = 82;

    actors.rover.x = 136;
    actors.rover.z = 60;
    actors.rover.y = surfaceHeightAt(136, 60);
    actors.rover.yaw = 2.15;

    const wm = quest.beacons.find((b) => b.id === 'windmill');
    const vd = quest.beacons.find((b) => b.id === 'viaduct');
    const lh = quest.beacons.find((b) => b.id === 'lighthouse');
    if (wm) { wm.lit = true; wm.litAnim = 1; quest.discoveredLandmarks.add('windmill'); }
    if (vd) { vd.lit = true; vd.litAnim = 1; quest.discoveredLandmarks.add('viaduct'); }
    if (lh) { lh.lit = true; lh.litAnim = 1; quest.discoveredLandmarks.add('lighthouse'); }
    quest.totalBeaconsLit = 3;
    quest.relics.slice(0, 8).forEach((r) => { r.collected = true; });
    quest.totalRelics = 8;
    quest.trackedLandmarkId = 'sundial';
    quest.customPin = null;

    // Run real sailing physics for 20 frames so hull lean & light spray particles settle naturally!
    const sailInput = { forward: true, backward: false, left: false, right: false, sprint: false, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 20; i++) {
      stepActors(actors, sailInput, actors.skiff.yaw, 1 / 60, emit);
      renderer.updateParticles(1 / 60);
    }
    updateQuests(quest, actors, 0.016, null, null);
    triggerBanner(quest, 'SOLSTICE BEACON KINDLED · 3 / 5', 'SOLSTICE LIGHTHOUSE', 4.5);

    // Sweeping elevated three-quarter chase angle over open Sapphire Bay: full curved-sail Tide Skiff, outrigger,
    // masthead pennant, Traveler at helm & long tapered V-wake ribbons facing Solstice Lighthouse & Sun-Arch Viaduct!
    const camX = actors.skiff.x - 18.5;
    const camZ = actors.skiff.z + 18.2;
    renderer.camera.override = {
      pos: [camX, 8.6, camZ],
      target: [122.0, 17.5, 56.0],
    };
    renderer.camera.yaw = Math.atan2(122.0 - camX, 56.0 - camZ);
    return true;
  }

  if (sceneName === 'map') {
    // Interactive Cartographic World Map open over the sunlit archipelago showing 3/5 kindled beacons,
    // charted landmarks, Rover + Skiff positions, exact shaded relief contours, and plotted golden route!
    state.timeOfDay = 0.38;
    actors.mode = 'foot';
    actors.player.x = 22;
    actors.player.z = -18;
    actors.player.y = surfaceHeightAt(22, -18);
    actors.player.yaw = -0.35;

    actors.rover.x = 32;
    actors.rover.z = -18;
    actors.rover.y = surfaceHeightAt(32, -18);

    actors.skiff.x = -76;
    actors.skiff.z = 192;

    for (const id of ['lighthouse', 'windmill', 'viaduct']) {
      const b = quest.beacons.find((x) => x.id === id);
      if (b) { b.lit = true; b.litAnim = 1; }
      quest.discoveredLandmarks.add(id);
    }
    quest.discoveredLandmarks.add('harbor');
    quest.totalBeaconsLit = 3;
    quest.relics.slice(0, 9).forEach((r) => { r.collected = true; });
    quest.totalRelics = 9;
    quest.trackedLandmarkId = 'observatory';
    quest.customPin = null;
    updateQuests(quest, actors, 0.016, null, null);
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
