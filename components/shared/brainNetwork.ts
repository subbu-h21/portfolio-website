/**
 * A brain as a 3D network for the About plate, and the activity that runs through it.
 *
 * The shape is a signed distance built from ellipsoids: two cerebral hemispheres
 * with the longitudinal fissure cut between them, frontal and temporal lobes, the
 * cerebellum and the brain stem. Nodes are spread over a thin shell under its
 * surface (so the shape reads from the node cloud alone, with no outline), and each
 * links to its nearest neighbours. Everything is seeded, so the server and the
 * client build the same brain and the same still frame.
 *
 * Axes: x runs back (front is -x), y runs down, z runs across; units are about the
 * brain's half-length.
 */

export type V3 = { x: number; y: number; z: number };

/** A small seeded random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ───────── the shape ───────── */

type Ellipsoid = { c: V3; r: V3 };
const E = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Ellipsoid => ({ c: { x: cx, y: cy, z: cz }, r: { x: rx, y: ry, z: rz } });

const PARTS: Ellipsoid[] = [];
/** Hollows cut out of the union: the notch between frontal and temporal lobes, and the one above the cerebellum. */
const CUTS: Ellipsoid[] = [];
for (const s of [-1, 1]) {
  PARTS.push(
    E(0.02, -0.06, 0.37 * s, 0.86, 0.6, 0.36), // hemisphere, a high dome
    E(-0.46, 0.04, 0.34 * s, 0.46, 0.46, 0.33), // frontal lobe, rounder and lower
    E(0.5, -0.02, 0.32 * s, 0.42, 0.44, 0.3), // occipital lobe
    E(-0.02, 0.32, 0.43 * s, 0.52, 0.22, 0.24), // temporal lobe, low at the side
    E(0.56, 0.5, 0.2 * s, 0.3, 0.19, 0.25), // cerebellum, one half
  );
  CUTS.push(E(-0.5, 0.42, 0.42 * s, 0.24, 0.12, 0.3), E(0.5, 0.33, 0.24 * s, 0.32, 0.05, 0.4));
}

function ellipsoid(p: V3, e: Ellipsoid) {
  const x = (p.x - e.c.x) / e.r.x;
  const y = (p.y - e.c.y) / e.r.y;
  const z = (p.z - e.c.z) / e.r.z;
  return (Math.sqrt(x * x + y * y + z * z) - 1) * Math.min(e.r.x, e.r.y, e.r.z);
}
function capsule(p: V3, a: V3, b: V3, r: number) {
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / (ab.x * ab.x + ab.y * ab.y + ab.z * ab.z)));
  return Math.hypot(p.x - a.x - ab.x * t, p.y - a.y - ab.y * t, p.z - a.z - ab.z * t) - r;
}

/** Negative inside the brain. */
export function brainSdf(p: V3) {
  let d = Infinity;
  for (const e of PARTS) d = Math.min(d, ellipsoid(p, e));
  for (const c of CUTS) d = Math.max(d, -ellipsoid(p, c));
  d = Math.min(d, capsule(p, { x: 0.22, y: 0.3, z: 0 }, { x: 0.3, y: 0.98, z: 0 }, 0.12)); // brain stem
  // the longitudinal fissure: a thin cut between the hemispheres, deep at the top, closed underneath
  if (p.y < 0.22) d = Math.max(d, 0.045 - Math.abs(p.z));
  return d;
}

/* ───────── nodes on a shell under the surface; links to near neighbours ───────── */

const TARGET = 250;
const GAP = 0.094;

export const NODES: V3[] = (() => {
  const r = rng(29);
  const pts: V3[] = [];
  for (let k = 0; k < 60000 && pts.length < TARGET; k++) {
    const p = { x: -1.0 + r() * 2.0, y: -0.7 + r() * 1.75, z: -0.85 + r() * 1.7 };
    const d = brainSdf(p);
    // mostly a shell just under the surface, a few deeper inside
    if (d > -0.004 || d < (r() < 0.05 ? -0.3 : -0.075)) continue;
    if (pts.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2 < GAP * GAP)) continue;
    pts.push(p);
  }
  return pts;
})();

export const EDGES: [number, number][] = (() => {
  const n = NODES.length;
  const deg = new Array(n).fill(0);
  const seen = new Set<string>();
  const out: [number, number][] = [];
  const d2 = (a: V3, b: V3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  for (let i = 0; i < n; i++) {
    const near = NODES.map((q, j) => [j, d2(NODES[i], q)] as [number, number])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 4);
    for (const [j, dd] of near) {
      if (dd > 0.26 * 0.26) continue;
      const a = NODES[i], b = NODES[j];
      // no links across the fissure, and none through empty space
      if (a.z * b.z < 0 && Math.min(a.y, b.y) < 0.22) continue;
      if (brainSdf({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }) > 0.02) continue;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key) || deg[i] >= 5 || deg[j] >= 5) continue;
      seen.add(key);
      deg[i]++;
      deg[j]++;
      out.push([i, j]);
    }
  }
  return out;
})();

/** For each node: [neighbour, edge index] pairs. */
export const LINKS: [number, number][][] = (() => {
  const l: [number, number][][] = NODES.map(() => []);
  EDGES.forEach(([a, b], e) => {
    l[a].push([b, e]);
    l[b].push([a, e]);
  });
  return l;
})();

/** The point the brain turns about: the middle of its extent. */
export const CENTRE: V3 = (() => {
  const ext = (f: (p: V3) => number) => (Math.min(...NODES.map(f)) + Math.max(...NODES.map(f))) / 2;
  return { x: ext((p) => p.x), y: ext((p) => p.y), z: ext((p) => p.z) };
})();

/* ───────── viewing: a slow turn about the vertical, a slight fixed tilt, a gentle sway ───────── */

export const TURN = 34; // seconds per revolution
const TILT = -0.32; // radians: seen a little from above
const DIST = 3.4; // camera distance, in brain units

export type View = { yaw: number; sway: number };
export const viewAt = (t: number, still = false): View =>
  still ? { yaw: 0.75, sway: 0 } : { yaw: 0.75 + (2 * Math.PI * t) / TURN, sway: 0.05 * Math.sin((2 * Math.PI * t) / 11) };

/** Rotate and project a node: screen x, y (before scaling), and nearness 0 (back) .. 1 (front). */
export function project(p: V3, v: View, out: { x: number; y: number; n: number }) {
  let x = p.x - CENTRE.x;
  let y = p.y - CENTRE.y;
  let z = p.z - CENTRE.z;
  // yaw about the vertical
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  // a slight roll for the sway
  const cs = Math.cos(v.sway), ss = Math.sin(v.sway);
  [x, y] = [x * cs - y * ss, x * ss + y * cs];
  // tilt toward the viewer
  const ct = Math.cos(TILT), st = Math.sin(TILT);
  [y, z] = [y * ct - z * st, y * st + z * ct];
  const k = DIST / (DIST + z);
  out.x = x * k;
  out.y = y * k;
  out.n = Math.max(0, Math.min(1, 0.5 - z / 1.8));
  return out;
}

/** The largest projected extent over a full turn, so the brain never leaves its box. */
export const EXTENT = (() => {
  const o = { x: 0, y: 0, n: 0 };
  let ex = 0, ey = 0;
  for (let a = 0; a < 48; a++) {
    for (const sway of [-0.05, 0, 0.05]) {
      for (const p of NODES) {
        project(p, { yaw: (a / 48) * 2 * Math.PI, sway }, o);
        ex = Math.max(ex, Math.abs(o.x));
        ey = Math.max(ey, Math.abs(o.y));
      }
    }
  }
  return { x: ex, y: ey };
})();

/* ───────── activity ───────── */

export type Pulse = { e: number; from: number; to: number; start: number; dur: number; energy: number; dir: V3 | null };

export type Brain = {
  now: number;
  act: Float32Array;
  rest: Float32Array;
  edge: Float32Array;
  pulses: Pulse[];
  next: number;
  count: number;
  random: () => number;
};

const SPEED = 1.5; // brain units per second along a link
const NODE_TAU = 0.5;
const EDGE_TAU = 0.32;
const REFRACTORY = 0.85;
const HOP = 0.9;

/** Where cascades start and which way they lean: frontal back, occipital forward, temporal up, parietal down, cerebellum up. */
const ORIGINS: { at: V3; dir: V3 | null }[] = [
  { at: { x: -0.8, y: 0.0, z: 0.3 }, dir: { x: 1, y: 0, z: 0 } },
  { at: { x: -0.8, y: 0.0, z: -0.3 }, dir: { x: 1, y: 0, z: 0.2 } },
  { at: { x: 0.85, y: -0.05, z: 0.3 }, dir: { x: -1, y: 0, z: 0 } },
  { at: { x: -0.05, y: 0.4, z: 0.55 }, dir: { x: 0, y: -1, z: -0.3 } },
  { at: { x: -0.05, y: 0.4, z: -0.55 }, dir: { x: 0, y: -1, z: 0.3 } },
  { at: { x: 0.15, y: -0.55, z: 0.25 }, dir: { x: -0.2, y: 1, z: 0 } },
  { at: { x: 0.56, y: 0.55, z: 0 }, dir: { x: -0.5, y: -1, z: 0 } },
];

export function createBrain(seed: number): Brain {
  return {
    now: 0,
    act: new Float32Array(NODES.length),
    rest: new Float32Array(NODES.length),
    edge: new Float32Array(EDGES.length),
    pulses: [],
    next: 0.2,
    count: 0,
    random: rng(seed),
  };
}

function nearest(p: V3) {
  let best = 0, bd = Infinity;
  NODES.forEach((q, i) => {
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

function fire(b: Brain, i: number, energy: number, dir: V3 | null) {
  b.act[i] = Math.max(b.act[i], Math.min(1, 0.55 + 0.45 * energy));
  b.rest[i] = b.now + REFRACTORY;
  for (const [j, e] of LINKS[i]) {
    if (b.rest[j] > b.now) continue;
    const a = NODES[i], c = NODES[j];
    const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z;
    const len = Math.hypot(dx, dy, dz);
    let bias = 1;
    if (dir) {
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (len * Math.hypot(dir.x, dir.y, dir.z));
      bias = 0.45 + 0.55 * Math.max(0, dot + 0.25);
    }
    const p = Math.min(0.95, (0.3 + 0.6 * Math.min(1, energy)) * bias);
    if (b.random() < p) {
      b.pulses.push({ e, from: i, to: j, start: b.now + 0.02 + 0.05 * b.random(), dur: len / SPEED, energy: energy * HOP, dir });
    }
  }
}

function cascade(b: Brain) {
  const big = b.count % 4 === 3;
  const o = ORIGINS[Math.floor(b.random() * ORIGINS.length)];
  const jitter = () => (b.random() - 0.5) * 0.2;
  for (let s = 0; s < (big ? 3 : 1); s++) {
    fire(b, nearest({ x: o.at.x + jitter(), y: o.at.y + jitter(), z: o.at.z + jitter() }), big ? 1.25 : 0.8 + 0.15 * b.random(), o.dir);
  }
  b.count++;
  b.next = b.now + 0.7 + 0.8 * b.random();
}

export function step(b: Brain, dt: number) {
  b.now += dt;
  const kn = Math.exp(-dt / NODE_TAU);
  const ke = Math.exp(-dt / EDGE_TAU);
  for (let i = 0; i < b.act.length; i++) b.act[i] *= kn;
  for (let i = 0; i < b.edge.length; i++) b.edge[i] *= ke;
  if (b.now >= b.next) cascade(b);
  if (b.random() < dt * 2.5) {
    const i = Math.floor(b.random() * NODES.length);
    b.act[i] = Math.max(b.act[i], 0.3);
  }
  const live: Pulse[] = [];
  for (const p of b.pulses) {
    if (b.now < p.start) { live.push(p); continue; }
    b.edge[p.e] = 1;
    if (b.now >= p.start + p.dur) {
      if (b.rest[p.to] <= b.now && p.energy > 0.2) fire(b, p.to, p.energy, p.dir);
      continue;
    }
    live.push(p);
  }
  b.pulses = live;
}

/** The still frame: a larger wave from the frontal lobe, part-way through. */
export function stillBrain(): Brain {
  const b = createBrain(11);
  b.random = rng(3);
  for (const p of [{ x: -0.82, y: -0.05, z: 0.3 }, { x: -0.75, y: 0.15, z: 0.35 }, { x: -0.7, y: -0.25, z: 0.2 }]) fire(b, nearest(p), 1.2, ORIGINS[0].dir);
  b.next = Infinity;
  for (let t = 0; t < 0.55; t += 1 / 60) step(b, 1 / 60);
  return b;
}

/** A pulse's position along its link (0..1), or -1 if it has not left yet. */
export function pulseProgress(b: Brain, p: Pulse) {
  if (b.now < p.start) return -1;
  return Math.min(1, (b.now - p.start) / p.dur);
}
