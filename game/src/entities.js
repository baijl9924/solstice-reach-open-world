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

  // Deployable Wind-Glider Wing (canvas & bamboo arch)
  const glider = new MeshBuilder();
  glider.addTiltedBox(-1.15, 0, 0, 2.35, 0.08, 1.25, cream, 0, 0, -0.14);
  glider.addTiltedBox(1.15, 0, 0, 2.35, 0.08, 1.25, cream, 0, 0, 0.14);
  glider.addTiltedBox(-1.95, 0.12, 0, 0.72, 0.09, 1.26, vermilion, 0, 0, -0.14);
  glider.addTiltedBox(1.95, 0.12, 0, 0.72, 0.09, 1.26, vermilion, 0, 0, 0.14);
  glider.addBox(0, -0.1, 0, 4.4, 0.1, 0.12, brass);
  glider.addBox(0, -0.42, 0.18, 0.1, 0.65, 0.1, leather);

  return {
    body: body.build(),
    leg: leg.build(),
    arm: arm.build(),
    glider: glider.build(),
  };
}

export function createRoverMeshes() {
  const chassis = new MeshBuilder();
  const teal = [0.16, 0.56, 0.6];
  const cream = [0.95, 0.91, 0.82];
  const brass = [0.88, 0.68, 0.28];
  const vermilion = [0.86, 0.26, 0.2];
  const iron = [0.18, 0.22, 0.27];
  const leather = [0.56, 0.35, 0.2];

  // Lower armored skid plate & suspension rails
  chassis.addBox(0, 0.78, 0, 2.15, 0.44, 4.35, iron);
  // Sculpted main body hull (cream & teal two-tone)
  chassis.addBox(0, 1.22, -0.1, 2.25, 0.68, 4.1, teal);
  chassis.addTiltedBox(0, 1.48, 1.45, 1.95, 0.42, 1.45, cream, 0, 0.18);
  // Wide flared wheel fenders
  for (const sx of [-1.18, 1.18]) {
    chassis.addBox(sx, 1.18, 1.38, 0.48, 0.22, 1.35, brass);
    chassis.addBox(sx, 1.18, -1.38, 0.48, 0.22, 1.35, brass);
  }
  // Open cockpit & driver bucket seat + steering column
  chassis.addBox(0, 1.35, -0.15, 1.45, 0.36, 1.35, [0.12, 0.16, 0.21]);
  chassis.addBox(0, 1.75, -0.58, 1.15, 0.92, 0.28, leather);
  chassis.addBox(0, 1.72, 0.48, 0.14, 0.6, 0.14, iron);
  // Tubular brass roll-cage & windshield visor
  for (const sx of [-0.94, 0.94]) {
    chassis.addTiltedBox(sx, 2.02, 0.52, 0.12, 1.15, 0.12, brass, 0, -0.35);
    chassis.addBox(sx, 2.02, -0.95, 0.12, 1.18, 0.12, brass);
    chassis.addBox(sx, 2.52, -0.3, 0.12, 0.12, 1.55, brass);
  }
  chassis.addBox(0, 2.52, 0.38, 1.96, 0.14, 0.18, brass);
  chassis.addBox(0, 2.52, -0.95, 1.96, 0.14, 0.18, brass);
  // Roof expedition pack & twin rear aero wind-fins
  chassis.addBox(0, 2.68, -0.45, 1.45, 0.34, 0.95, vermilion);
  chassis.addTiltedBox(-0.82, 1.88, -1.92, 0.12, 0.95, 1.1, vermilion, 0, -0.25);
  chassis.addTiltedBox(0.82, 1.88, -1.92, 0.12, 0.95, 1.1, vermilion, 0, -0.25);
  // Twin glowing brass headlamps & rear boost thruster ports
  for (const sx of [-0.72, 0.72]) {
    chassis.addCylinder(sx, 1.32, 2.15, 0.24, 0.24, 0.22, 8, [1.0, 0.92, 0.62], 1.7);
    chassis.addBox(sx, 1.16, -2.14, 0.48, 0.32, 0.24, [1.0, 0.45, 0.22], 0, 1.3);
  }
  // Front brass bull-bar bumper
  chassis.addBox(0, 0.98, 2.32, 2.1, 0.22, 0.24, brass);

  // Off-road chunky wheel with brass hubcap (oriented along X axle)
  const wheel = new MeshBuilder();
  const segs = 12;
  const rOut = 0.68, halfW = 0.26;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const y0 = Math.cos(a0) * rOut, z0 = Math.sin(a0) * rOut;
    const y1 = Math.cos(a1) * rOut, z1 = Math.sin(a1) * rOut;
    wheel.addQuad([-halfW, y0, z0], [-halfW, y1, z1], [halfW, y1, z1], [halfW, y0, z0], [0.16, 0.18, 0.22]);
    wheel.addTri([halfW, 0, 0], [halfW, y0, z0], [halfW, y1, z1], i % 2 === 0 ? brass : [0.24, 0.27, 0.32]);
    wheel.addTri([-halfW, 0, 0], [-halfW, y1, z1], [-halfW, y0, z0], i % 2 === 0 ? brass : [0.24, 0.27, 0.32]);
  }

  return { chassis: chassis.build(), wheel: wheel.build() };
}

export function createSkiffMesh() {
  const mb = new MeshBuilder();
  const cedar = [0.56, 0.34, 0.2];
  const cream = [0.96, 0.93, 0.84];
  const vermilion = [0.86, 0.26, 0.2];
  const teal = [0.16, 0.56, 0.6];
  const brass = [0.88, 0.68, 0.28];

  // Sleek tapered hull
  mb.addBox(0, 0.42, 0, 2.2, 0.85, 5.2, cedar);
  mb.addBox(0, 0.88, -0.1, 2.38, 0.22, 5.3, teal);
  // Pointed wooden bow prow & brass ornament
  mb.addTiltedBox(0, 0.62, 3.25, 1.45, 0.72, 1.7, cedar, 0, -0.22);
  mb.addCylinder(0, 1.0, 4.05, 0.12, 0.05, 0.95, 6, brass);
  // Outrigger cross-beams & side stabilizing pontoon
  mb.addBox(1.55, 0.78, 0.8, 3.0, 0.16, 0.18, cedar);
  mb.addBox(1.55, 0.78, -1.0, 3.0, 0.16, 0.18, cedar);
  mb.addBox(2.85, 0.35, -0.1, 0.62, 0.55, 4.2, cream);
  mb.addBox(2.85, 0.66, -0.1, 0.68, 0.14, 4.25, vermilion);
  // Tall wooden mast + billowing painted lateen sail
  mb.addCylinder(0, 0.8, 0.4, 0.14, 0.09, 7.6, 7, cedar);
  mb.addTiltedBox(0, 4.5, -0.75, 0.16, 5.8, 3.8, cream, 0.1, -0.14, 0.08);
  mb.addTiltedBox(0.02, 5.6, -0.65, 0.19, 1.45, 2.9, vermilion, 0.1, -0.14, 0.08);
  // Warm stern lantern
  mb.addCylinder(0, 0.9, -2.55, 0.1, 0.08, 1.5, 5, brass);
  mb.addBox(0, 2.38, -2.55, 0.42, 0.52, 0.42, [1.0, 0.86, 0.46], 0, 1.4);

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
    const maxSpd = player.gliding
      ? PLAYER_CFG.glideSpeed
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
      player.vy = lerp(player.vy, PLAYER_CFG.glideFall, 6 * dt);
      player.stamina = Math.max(0, player.stamina - 12 * dt);
      if (player.stamina <= 1) player.gliding = false;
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

    // Tire dust or water splash trails!
    if (emitParticle && Math.abs(rover.speed) > 5.5) {
      const rx = Math.cos(rover.yaw), rz = -Math.sin(rover.yaw);
      const isWet = gY < 0.35;
      for (const side of [-1.05, 1.05]) {
        if (Math.random() < 0.65) {
          emitParticle(
            rover.x - fx * 1.85 + rx * side,
            rover.y + 0.35,
            rover.z - fz * 1.85 + rz * side,
            -fx * 2.4 + (Math.random() - 0.5) * 1.4,
            isWet ? 2.2 + Math.random() * 1.4 : 0.9 + Math.random() * 0.9,
            -fz * 2.4 + (Math.random() - 0.5) * 1.4,
            isWet ? [0.88, 0.97, 1.0] : boosting ? [0.98, 0.86, 0.62] : [0.88, 0.82, 0.68],
            isWet ? 0.5 : 0.58,
            0.48 + Math.random() * 0.28,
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
