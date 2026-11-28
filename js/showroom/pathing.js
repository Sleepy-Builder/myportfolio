/**
 * Showroom — visitor path planning
 * Walkable space (hall, doorway, entrance steps, sidewalk), segment checks against
 * every collider, a waypoint graph whose edges are all verified wall-free, and
 * A* with string-pulling. Nothing planned here can pass through a wall.
 */
import { ROOM } from './room.js';
/* ---------------- walkable space ---------------- */

const zF = ROOM.zFront;
const STREET_END = ROOM.street.halfW - 2;
/** Where visitors appear on, and leave along, the sidewalk. */
export const STREET_SPAWN = [{ x: -STREET_END, z: zF + 5 }, { x: STREET_END, z: zF + 5 }];

export function walkableAt(x, z, colliders) {
  const inHall = Math.abs(x) < ROOM.halfW - 0.45 && z < zF - 0.3 && z > ROOM.zBack + 0.45;
  const inDoor = Math.abs(x) < ROOM.door.w / 2 - 0.35 && z >= zF - 0.3 && z <= zF + 0.5;
  const onSteps = Math.abs(x) < 2.2 - 0.35 && z > zF + 0.5 && z <= zF + 1.4;
  const onSidewalk = Math.abs(x) <= STREET_END + 0.1 && z > zF + 1.4 && z < zF + ROOM.street.depth - 1;
  if (!inHall && !inDoor && !onSteps && !onSidewalk) return false;
  return !colliders.some((c) => x > c.minX - 0.12 && x < c.maxX + 0.12 && z > c.minZ - 0.12 && z < c.maxZ + 0.12);
}

/** Floor height under a visitor: hall level indoors, down the three steps to the sidewalk. */
export function groundY(z) {
  const sy = ROOM.street.y;
  const t = Math.min(1, Math.max(0, (z - (zF + 0.45)) / 0.95));
  return sy * t;
}

export function clearSegment(a, b, colliders) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(2, Math.ceil(d / 0.15));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!walkableAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, colliders)) return false;
  }
  return true;
}

export function buildGraph(spots, colliders) {
  const P = (x, z) => ({ x, z });
  const nodes = [
    ...STREET_SPAWN.map((s) => P(s.x, s.z)),              // along the sidewalk (spawn / exit)
    P(-8, zF + 4.6), P(8, zF + 4.6), P(-2.5, zF + 3), P(2.5, zF + 3),
    P(0, zF + 2.2), P(0, zF + 1.0), P(0, zF + 0.1), P(0, zF - 1.2),
    P(0, 2.4), P(0, 0.4), P(-2.4, 0.0), P(2.4, 0.0), P(-4.9, -0.8), P(4.9, -0.8),
    P(-4.9, -5), P(4.9, -5), P(0, -6.2)
  ];
  for (const z of [-7, -9, -12, -15, -18, -21, -24, -28.5]) nodes.push(P(-3.4, z), P(3.4, z));
  for (const z of [-9, -15, -21, -24.5, -30.5]) nodes.push(P(0, z));
  spots.forEach((s) => nodes.push(s));
  const valid = nodes.filter((n) => walkableAt(n.x, n.z, colliders));
  valid.forEach((n, i) => { n.id = i; n.edges = []; });
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      const a = valid[i], b = valid[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 9) continue;
      if (clearSegment(a, b, colliders)) { a.edges.push(b); b.edges.push(a); }
    }
  }
  return valid;
}

function nearestNode(nodes, x, z, colliders) {
  let best = null, bd = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bd && clearSegment({ x, z }, n, colliders)) { bd = d; best = n; }
  }
  return best;
}

/** A* over the graph, then pull the string to remove unneeded corners. */
export function findPath(nodes, from, to, colliders) {
  const start = nearestNode(nodes, from.x, from.z, colliders);
  const goal = nearestNode(nodes, to.x, to.z, colliders) || to;
  if (!start) return null;
  const h = (n) => Math.hypot(n.x - goal.x, n.z - goal.z);
  const open = new Set([start]);
  const g = new Map([[start, 0]]);
  const came = new Map();
  while (open.size) {
    let cur = null, cf = Infinity;
    for (const n of open) { const f = g.get(n) + h(n); if (f < cf) { cf = f; cur = n; } }
    if (cur === goal) break;
    open.delete(cur);
    for (const nb of cur.edges) {
      const ng = g.get(cur) + Math.hypot(nb.x - cur.x, nb.z - cur.z);
      if (ng < (g.get(nb) ?? Infinity)) { g.set(nb, ng); came.set(nb, cur); open.add(nb); }
    }
  }
  if (!came.has(goal) && goal !== start) return null;
  const path = [goal];
  while (path[0] !== start) path.unshift(came.get(path[0]));
  const pts = [{ x: from.x, z: from.z }, ...path, { x: to.x, z: to.z }];
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !clearSegment(pts[i], pts[j], colliders)) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}
