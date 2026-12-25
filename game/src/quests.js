// Expedition quest progression, 5 Solstice Beacons, 18 collectible Sun-Relics, region discovery, and interaction prompts.

import { LANDMARKS, RELIC_SITES } from './config.js';
import { landmarkAnchor, planRoute } from './routes.js';
import { regionNameAt, surfaceHeightAt } from './terrain.js';

export function createQuestState(beacons) {
  const relics = RELIC_SITES.map((r) => ({
    ...r,
    y: Math.max(1.8, surfaceHeightAt(r.x, r.z) + 1.85),
    collected: false,
  }));

  return {
    beacons,
    relics,
    discoveredLandmarks: new Set(['harbor']),
    discoveredRegions: new Set(['Sapphire Cove']),
    currentRegion: 'Sapphire Cove',
    trackedLandmarkId: 'lighthouse',
    customPin: null, // { x, z, label }
    route: null,
    banner: null, // { sub, main, timer }
    activePrompt: null, // { key, text, action }
    totalBeaconsLit: 0,
    totalRelics: 0,
    allComplete: false,
  };
}

export function triggerBanner(quest, sub, main, duration = 3.8) {
  quest.banner = { sub, main, timer: duration };
}

export function pickNextUnlitBeacon(quest, px, pz) {
  let best = null;
  let bestD = Infinity;
  for (const b of quest.beacons) {
    if (b.lit) continue;
    const d = Math.hypot(b.x - px, b.z - pz);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function getActiveTarget(quest) {
  if (quest.customPin) {
    return {
      x: quest.customPin.x,
      z: quest.customPin.z,
      name: quest.customPin.label || 'Custom Waypoint',
      isCustom: true,
    };
  }
  const lm = LANDMARKS.find((l) => l.id === quest.trackedLandmarkId) || LANDMARKS[1];
  const anchor = landmarkAnchor(lm.id);
  return { x: anchor.x, z: anchor.z, name: lm.name, landmarkId: lm.id, isCustom: false };
}

export function refreshRoute(quest, px, pz) {
  const target = getActiveTarget(quest);
  quest.route = planRoute(px, pz, target.x, target.z);
}

export function igniteBeacon(quest, beacon, emitParticle, audio) {
  if (beacon.lit) return false;
  beacon.lit = true;
  beacon.litAnim = 1.0;
  quest.totalBeaconsLit = quest.beacons.filter((b) => b.lit).length;
  quest.discoveredLandmarks.add(beacon.id);

  // Dramatic burst of golden embers & light sparks
  if (emitParticle) {
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 11;
      emitParticle(
        beacon.x, beacon.y + 0.5, beacon.z,
        Math.cos(a) * spd, 7 + Math.random() * 14, Math.sin(a) * spd,
        i % 3 === 0 ? [1.0, 0.96, 0.72] : [1.0, 0.65, 0.24],
        1.15,
        1.2 + Math.random() * 0.9,
      );
    }
  }
  if (audio) audio.playBeaconChime(quest.totalBeaconsLit);

  if (quest.totalBeaconsLit >= quest.beacons.length) {
    quest.allComplete = true;
    triggerBanner(quest, 'EXPEDITION COMPLETE · 5 / 5 BEACONS LIT', 'SOLSTICE REACH RESTORED', 6.0);
  } else {
    triggerBanner(quest, `SOLSTICE BEACON KINDLED · ${quest.totalBeaconsLit} / ${quest.beacons.length}`, beacon.name.toUpperCase(), 4.5);
    const next = pickNextUnlitBeacon(quest, beacon.x, beacon.z);
    if (next) quest.trackedLandmarkId = next.id;
  }
  return true;
}

export function updateQuests(quest, actors, dt, emitParticle, audio) {
  const { player, rover, skiff } = actors;

  // Update banner fade timer
  if (quest.banner) {
    quest.banner.timer -= dt;
    if (quest.banner.timer <= 0) quest.banner = null;
  }

  // Smoothly animate beacon ignition glow
  for (const b of quest.beacons) {
    if (b.lit && b.litAnim < 1) b.litAnim = Math.min(1, b.litAnim + dt * 1.4);
  }

  // Region & landmark proximity discovery
  const reg = regionNameAt(player.x, player.z);
  if (reg !== quest.currentRegion) {
    quest.currentRegion = reg;
    if (!quest.discoveredRegions.has(reg)) {
      quest.discoveredRegions.add(reg);
      triggerBanner(quest, 'REGION DISCOVERED', reg.toUpperCase(), 3.4);
    }
  }
  for (const lm of LANDMARKS) {
    if (!quest.discoveredLandmarks.has(lm.id) && Math.hypot(player.x - lm.x, player.z - lm.z) < 58) {
      quest.discoveredLandmarks.add(lm.id);
      triggerBanner(quest, 'LANDMARK CHARTED', lm.name.toUpperCase(), 3.6);
      if (audio) audio.playDiscoveryChord();
    }
  }

  // Collect nearby Sun-Relics
  for (const r of quest.relics) {
    if (r.collected) continue;
    const d = Math.hypot(player.x - r.x, player.z - r.z);
    if (d < 4.8 && Math.abs(player.y - r.y) < 4.5) {
      r.collected = true;
      quest.totalRelics++;
      player.stamina = 100;
      rover.boost = 100;
      if (emitParticle) {
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          emitParticle(r.x, r.y, r.z, Math.cos(a) * 5, 4 + Math.random() * 5, Math.sin(a) * 5, [0.45, 0.96, 1.0], 0.8, 0.85);
        }
      }
      if (audio) audio.playRelicPing();
      triggerBanner(quest, `SUN-RELIC COLLECTED · ${quest.totalRelics} / ${quest.relics.length}`, r.name.toUpperCase(), 2.6);
    }
  }

  // Clear custom waypoint automatically upon arrival
  if (quest.customPin && Math.hypot(player.x - quest.customPin.x, player.z - quest.customPin.z) < 16) {
    triggerBanner(quest, 'WAYPOINT REACHED', (quest.customPin.label || 'CUSTOM PIN').toUpperCase(), 2.6);
    quest.customPin = null;
  }

  // Determine contextual [E] interaction prompt (beacon ignition takes top priority, then vehicle mount/dismount)
  let prompt = null;
  for (const b of quest.beacons) {
    if (!b.lit && Math.hypot(player.x - b.x, player.z - b.z) < 11.5) {
      prompt = { key: 'E', text: `Kindle ${b.name} Beacon`, action: { type: 'beacon', beacon: b } };
      break;
    }
  }

  if (!prompt) {
    if (actors.mode === 'foot') {
      const dRover = Math.hypot(player.x - rover.x, player.z - rover.z);
      const dSkiff = Math.hypot(player.x - skiff.x, player.z - skiff.z);
      if (dRover < 7.5) {
        prompt = { key: 'E', text: 'Drive Zephyr Rover', action: { type: 'boardRover' } };
      } else if (dSkiff < 9.5) {
        prompt = { key: 'E', text: 'Sail Tide Skiff', action: { type: 'boardSkiff' } };
      }
    } else if (actors.mode === 'rover' && Math.abs(rover.speed) < 6) {
      prompt = { key: 'E', text: 'Exit Zephyr Rover', action: { type: 'dismount' } };
    } else if (actors.mode === 'skiff' && Math.abs(skiff.speed) < 6) {
      prompt = { key: 'E', text: 'Leave Tide Skiff', action: { type: 'dismount' } };
    }
  }
  quest.activePrompt = prompt;

  refreshRoute(quest, player.x, player.z);
}
