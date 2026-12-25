// Road graph shortest-path route planner (Dijkstra) generating 3D trail chevrons and matching map paths.

import { LANDMARKS, ROAD_EDGES, ROAD_NODES } from './config.js';
import { surfaceHeightAt } from './terrain.js';

const NODES_BY_ID = new Map(ROAD_NODES.map((n) => [n.id, n]));

const ADJACENCY = new Map();
for (const n of ROAD_NODES) ADJACENCY.set(n.id, []);
for (const [aId, bId] of ROAD_EDGES) {
  const a = NODES_BY_ID.get(aId);
  const b = NODES_BY_ID.get(bId);
  if (!a || !b) continue;
  const w = Math.hypot(b.x - a.x, b.z - a.z);
  ADJACENCY.get(aId).push({ to: bId, w });
  ADJACENCY.get(bId).push({ to: aId, w });
}

function nearestNodeId(x, z) {
  let bestId = ROAD_NODES[0].id;
  let bestD = Infinity;
  for (const n of ROAD_NODES) {
    const d = Math.hypot(x - n.x, z - n.z);
    if (d < bestD) {
      bestD = d;
      bestId = n.id;
    }
  }
  return { id: bestId, dist: bestD };
}

function dijkstraPath(startId, goalId) {
  if (startId === goalId) return [NODES_BY_ID.get(startId)];
  const dist = new Map();
  const prev = new Map();
  const visited = new Set();
  for (const n of ROAD_NODES) dist.set(n.id, Infinity);
  dist.set(startId, 0);

  while (visited.size < ROAD_NODES.length) {
    let u = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (u === null || u === goalId) break;
    visited.add(u);
    for (const edge of ADJACENCY.get(u)) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.w;
      if (alt < dist.get(edge.to)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  const out = [];
  let cur = goalId;
  while (cur) {
    out.push(NODES_BY_ID.get(cur));
    cur = prev.get(cur);
  }
  out.reverse();
  return out;
}

// Subdivide a polyline into evenly spaced 3D world trail samples for smooth rendering and navigation.
function densifyPolyline(points, spacing = 14) {
  const dense = [];
  if (points.length === 0) return dense;
  let totalDist = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 0.5) continue;
    const steps = Math.max(1, Math.ceil(segLen / spacing));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = Math.max(0.4, surfaceHeightAt(x, z));
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      dense.push({ x, y, z, yaw, distAlong: totalDist + segLen * t });
    }
    totalDist += segLen;
  }
  const last = points[points.length - 1];
  dense.push({
    x: last.x,
    y: Math.max(0.4, surfaceHeightAt(last.x, last.z)),
    z: last.z,
    yaw: dense.length > 0 ? dense[dense.length - 1].yaw : 0,
    distAlong: totalDist,
  });
  return { samples: dense, totalLength: totalDist };
}

export function planRoute(fromX, fromZ, toX, toZ) {
  const direct = Math.hypot(toX - fromX, toZ - fromZ);
  if (direct < 36) {
    const pts = [{ x: fromX, z: fromZ }, { x: toX, z: toZ }];
    const { samples, totalLength } = densifyPolyline(pts, 10);
    return { nodes: pts, samples, totalLength };
  }

  const startN = nearestNodeId(fromX, fromZ);
  const goalN = nearestNodeId(toX, toZ);
  const graphPts = dijkstraPath(startN.id, goalN.id);

  // Trim first node if player is already past it heading toward the second node.
  const pts = [{ x: fromX, z: fromZ }];
  let startIdx = 0;
  if (graphPts.length >= 2) {
    const d0 = Math.hypot(graphPts[0].x - fromX, graphPts[0].z - fromZ);
    const d1 = Math.hypot(graphPts[1].x - fromX, graphPts[1].z - fromZ);
    const seg = Math.hypot(graphPts[1].x - graphPts[0].x, graphPts[1].z - graphPts[0].z);
    if (d1 < seg && d0 < seg) startIdx = 1;
  }
  for (let i = startIdx; i < graphPts.length; i++) {
    pts.push({ x: graphPts[i].x, z: graphPts[i].z });
  }
  if (Math.hypot(toX - pts[pts.length - 1].x, toZ - pts[pts.length - 1].z) > 6) {
    pts.push({ x: toX, z: toZ });
  }

  // If the road detour is dramatically longer than sailing across water directly, offer direct water/crow line.
  const { samples, totalLength } = densifyPolyline(pts, 13);
  if (totalLength > direct * 2.15 && startN.dist > 55) {
    const directPts = [{ x: fromX, z: fromZ }, { x: toX, z: toZ }];
    const alt = densifyPolyline(directPts, 14);
    return { nodes: directPts, samples: alt.samples, totalLength: alt.totalLength };
  }
  return { nodes: pts, samples, totalLength };
}

export function landmarkAnchor(landmarkId) {
  const lm = LANDMARKS.find((l) => l.id === landmarkId);
  if (!lm) return { x: 0, z: 0 };
  return { x: lm.x + lm.beaconOffset[0], z: lm.z + lm.beaconOffset[2] };
}
