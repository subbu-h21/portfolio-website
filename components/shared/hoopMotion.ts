/**
 * The hero's basketball, simulated in metres and seconds (y up, the floor at y = 0,
 * the rim centre at x = 0, 3.05 m up). Drawing lives in DotHoopShot.
 *
 * Physics, not keyframed fakery, wherever it matters:
 * - The player's root (pelvis, standing in for his centre of mass) is a chain of
 *   segments that join with matching position and velocity: eased ground moves,
 *   a push-off that ends exactly at the take-off velocity, then a true ballistic
 *   arc (g = 9.8 m/s²), then a landing that starts at the arrival velocity and is
 *   absorbed by the knees. Jump height and hang time follow from the take-off
 *   velocity. Feet are planted while on the floor (no skating) and leave it at
 *   take-off; strides are spaced by distance.
 * - The ball is a rigid body under gravity: dribbles bounce off the floor (with the
 *   period set by the hand's push), shots are solved from the release point for a
 *   45-55° entry, misses get a small aim error, and then a step simulation plays
 *   it out honestly against the rim (front and back as small circles), the
 *   backboard, the pole, the floor and the net.
 *
 * Shots: a Jordan-style dunk from near the free-throw line (long run-up, plant,
 * a one-metre rise, legs split, ball reaching forward in one hand, a beat at the
 * top, one-hand slam, a hang on the rim) about one cycle in three and never twice
 * running; the rest are a mid-range jumper, a deep shot, a leaning fadeaway and a
 * cradle layup, never the same kind twice running. About 58% go in overall.
 */

export type V = { x: number; y: number };

export const GRAV = 9.8;
export const TIME_SCALE = 0.85; // the whole scene runs slightly slow, ball and body on the same clock

export const RIM = { x: 0, y: 3.05, r: 0.225, tube: 0.012 };
export const BALL_R = 0.12;
export const BOARD = { x: 0.375, w: 0.05, y0: 2.9, y1: 3.95 };
export const POLE = { x: 1.05, w: 0.12, top: 3.32 };
export const NET = { depth: 0.42, bottom: 0.14 };
/**
 * The fixed frame: at least 3.3 m of court left of the rim centre and 1.3 m right of it (the backboard and
 * pole), and 4.4 m of height, so every arc stays inside. Nothing pans; the hoop never moves on screen. The
 * player may walk and run partly out of the frame between plays, but every release happens inside it.
 */
export const VIEW = { minLeft: 3.3, right: 1.3, h: 4.4 };

export const BODY = { thigh: 0.5, shin: 0.5, torso: 0.56, upper: 0.36, fore: 0.31, hand: 0.2 };
const STAND = 1.04; // pelvis height, standing tall with soft knees
const SHOULDER = { x: 0.01, y: 0.56 };
const NECK = { x: 0.015, y: 0.57 };
const TOE = { x: 0.25, y: -0.09 }; // the shoe's toe contact point from the ankle

/** Shapes in metres, y up, facing +x. */
export const PATHS = {
  // pelvis at 0, 0: broad chest and shoulders, narrow waist
  torso:
    "M -0.09 -0.03 C -0.105 0.15 -0.13 0.34 -0.125 0.44 C -0.12 0.52 -0.1 0.58 -0.05 0.6 C 0 0.615 0.06 0.61 0.1 0.575 C 0.135 0.53 0.14 0.46 0.12 0.4 C 0.1 0.33 0.085 0.24 0.085 0.15 C 0.085 0.08 0.1 0.02 0.1 -0.03 C 0.06 -0.07 -0.05 -0.07 -0.09 -0.03 Z",
  // along the thigh from the hip: loose shorts ending above the knee
  shorts: "M -0.07 -0.11 C 0.05 -0.115 0.18 -0.11 0.3 -0.1 L 0.3 0.1 C 0.18 0.11 0.05 0.115 -0.07 0.11 Z",
  // ankle at 0, 0: heel behind, toe in front, sole at -0.09
  shoe: "M -0.075 0.03 C -0.095 0 -0.095 -0.06 -0.072 -0.09 L 0.215 -0.09 C 0.255 -0.09 0.265 -0.06 0.25 -0.04 C 0.22 -0.01 0.15 0.005 0.07 0.03 L 0.03 0.065 C 0 0.072 -0.05 0.065 -0.075 0.03 Z",
  // head centre at 0, 0, close-cropped, no features
  head: "M -0.105 -0.015 C -0.115 0.09 -0.05 0.135 0.01 0.135 C 0.08 0.135 0.118 0.08 0.116 0.01 L 0.12 -0.035 C 0.12 -0.07 0.1 -0.1 0.065 -0.112 C 0.03 -0.122 -0.01 -0.116 -0.035 -0.092 C -0.07 -0.082 -0.1 -0.058 -0.105 -0.015 Z",
};

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (e0: number, e1: number, v: number) => {
  const x = clamp((v - e0) / (e1 - e0));
  return x * x * (3 - 2 * x);
};
const rad = (d: number) => (d * Math.PI) / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ZERO: V = { x: 0, y: 0 };
const rot = (o: V, a: number, v: V): V => ({ x: o.x + v.x * Math.cos(a) - v.y * Math.sin(a), y: o.y + v.x * Math.sin(a) + v.y * Math.cos(a) });

/* ───────── tracks: monotone cubic through keys (holds stay still, nothing overshoots) ───────── */

class Track {
  private t: number[];
  private v: number[];
  private m: number[];
  constructor(pts: [number, number][]) {
    this.t = pts.map((p) => p[0]);
    this.v = pts.map((p) => p[1]);
    const n = pts.length;
    this.m = new Array(n).fill(0);
    const d: number[] = [];
    for (let i = 0; i < n - 1; i++) d.push((this.v[i + 1] - this.v[i]) / (this.t[i + 1] - this.t[i]));
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue;
      const h0 = this.t[i] - this.t[i - 1];
      const h1 = this.t[i + 1] - this.t[i];
      this.m[i] = (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
  }
  at(x: number) {
    const { t, v, m } = this;
    const n = t.length;
    if (x <= t[0]) return v[0];
    if (x >= t[n - 1]) return v[n - 1];
    let i = 0;
    while (i < n - 2 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i];
    const u = (x - t[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * v[i + 1] + (u3 - u2) * h * m[i + 1];
  }
}

const CHS = ["ln", "hd", "wx", "wy", "ha", "gx", "gy", "ga", "bx", "by", "bo", "po", "wl"] as const;
type Ch = (typeof CHS)[number];
type Pose = Partial<Record<Ch, number>>;

function tracksOf(keys: { t: number; v: Pose }[]): Record<Ch, Track> {
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  const out = {} as Record<Ch, Track>;
  for (const ch of CHS) {
    const pts: [number, number][] = [];
    for (const k of sorted) {
      const val = k.v[ch];
      if (val === undefined) continue;
      if (pts.length && Math.abs(pts[pts.length - 1][0] - k.t) < 1e-6) pts[pts.length - 1][1] = val;
      else pts.push([k.t, val]);
    }
    out[ch] = new Track(pts.length ? pts : [[0, 0]]);
  }
  return out;
}

/* ───────── the root: eased moves and ballistic arcs, joined in position and velocity ───────── */

type Seg = { t0: number; t1: number; air: boolean; p0: V; v0: V; p1: V; v1: V };

function segAt(s: Seg, t: number): { p: V; v: V } {
  if (s.air) {
    const dt = clamp(t - s.t0, 0, s.t1 - s.t0);
    return {
      p: { x: s.p0.x + s.v0.x * dt, y: s.p0.y + s.v0.y * dt - 0.5 * GRAV * dt * dt },
      v: { x: s.v0.x, y: s.v0.y - GRAV * dt },
    };
  }
  const T = s.t1 - s.t0;
  const u = clamp((t - s.t0) / T);
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u, d11 = 3 * u2 - 2 * u;
  return {
    p: {
      x: h00 * s.p0.x + h10 * T * s.v0.x + h01 * s.p1.x + h11 * T * s.v1.x,
      y: h00 * s.p0.y + h10 * T * s.v0.y + h01 * s.p1.y + h11 * T * s.v1.y,
    },
    v: {
      x: (d00 * s.p0.x + d10 * T * s.v0.x + d01 * s.p1.x + d11 * T * s.v1.x) / T,
      y: (d00 * s.p0.y + d10 * T * s.v0.y + d01 * s.p1.y + d11 * T * s.v1.y) / T,
    },
  };
}

function rootAt(segs: Seg[], t: number) {
  if (!segs.length) return { p: ZERO, v: ZERO };
  if (t <= segs[0].t0) return { p: segs[0].p0, v: ZERO };
  for (const s of segs) if (t <= s.t1) return segAt(s, t);
  const l = segs[segs.length - 1];
  return { p: l.p1, v: ZERO };
}

type FootKey = { t: number; x: number; y: number; a: number };
type Dribble = { t0: number; t1: number; H: number; P: number; u: number; t1f: number; vb: number; tf: number; vUp: number; ahead: number };
type BallPhase = { t0: number; t1: number; mode: "hand" | "dribble" | "free"; dribble?: Dribble };
type Event = { t: number; s: number };

export type Kind = "dunk" | "mid" | "deep" | "fade" | "layup";

export type Shot = {
  kind: Kind;
  made: boolean;
  dur: number;
  endX: number;
  segs: Seg[];
  tracks: Record<Ch, Track>;
  feet: { near: Record<"x" | "y" | "a", Track>; far: Record<"x" | "y" | "a", Track> };
  ball: BallPhase[];
  release: number; // when the ball leaves the hands (for a dunk, the slam)
  path: V[]; // the free ball, 240 samples per second from the release
  net: Event[];
  rim: Event[];
  grip: V; // where the hand holds the rim during a hang
  guide: { at: V; t0: number; t1: number } | null;
};

/** Builds one shot: the root's segments, pose keys, footfalls, and the ball's phases. */
class Plan {
  t = 0;
  p: V;
  v: V = ZERO;
  segs: Seg[] = [];
  keys: { t: number; v: Pose }[] = [];
  near: FootKey[] = [];
  far: FootKey[] = [];
  ball: BallPhase[] = [];
  nearX: number;
  farX: number;
  constructor(x: number) {
    this.p = { x, y: STAND };
    this.nearX = x + 0.12;
    this.farX = x - 0.12;
  }
  move(dur: number, p1: V, v1: V = ZERO) {
    this.segs.push({ t0: this.t, t1: this.t + dur, air: false, p0: this.p, v0: this.v, p1, v1 });
    this.t += dur;
    this.p = p1;
    this.v = v1;
  }
  /** Ballistic flight from here with velocity v0: for `dur` seconds, or until the root comes back down to landY. */
  fly(v0: V, until: { dur?: number; landY?: number }) {
    const T = until.dur ?? (v0.y + Math.sqrt(v0.y * v0.y + 2 * GRAV * (this.p.y - (until.landY ?? STAND)))) / GRAV;
    const s: Seg = { t0: this.t, t1: this.t + T, air: true, p0: this.p, v0, p1: ZERO, v1: ZERO };
    const end = segAt(s, s.t1);
    s.p1 = end.p;
    s.v1 = end.v;
    this.segs.push(s);
    this.t += T;
    this.p = end.p;
    this.v = end.v;
    return T;
  }
  rootAt(t: number) {
    return rootAt(this.segs, t).p;
  }
  pose(t: number, v: Pose) {
    this.keys.push({ t, v });
  }
  /** A foot on the floor at x: lifted by `lift`, up on its toes by `toe` (0..1). */
  ground(which: "near" | "far", t: number, x: number, lift = 0, toe = 0) {
    const a = -toe * 0.8;
    const y = lift - (TOE.x * Math.sin(a) + TOE.y * Math.cos(a));
    (which === "near" ? this.near : this.far).push({ t, x, y, a });
    if (which === "near") this.nearX = x;
    else this.farX = x;
  }
  /** A foot in the air, placed relative to the root at that moment. */
  air(which: "near" | "far", t: number, dx: number, dy: number, angDeg: number) {
    const r = this.rootAt(t);
    (which === "near" ? this.near : this.far).push({ t, x: r.x + dx, y: r.y + dy, a: rad(angDeg) });
  }
  /** Both feet planted where they are now (holds them through a move). */
  plant(t: number) {
    this.ground("near", t, this.nearX);
    this.ground("far", t, this.farX);
  }
  shoulderAt(t: number, leanDeg: number) {
    return rot(this.rootAt(t), -rad(leanDeg), SHOULDER);
  }
}

/** Steps from here to x at a steady speed: each foot is planted while the other swings, and lands spaced by distance. */
function stride(
  pl: Plan, toX: number,
  o: { speed: number; step: number; lift: number; height: number; lean: number; swing?: boolean; startSpeed?: number; keepSpeed?: boolean },
) {
  const dx = toX - pl.p.x;
  if (Math.abs(dx) < 0.05) return;
  const dir = Math.sign(dx);
  const n = Math.max(1, Math.round(Math.abs(dx) / o.step));
  const len = dx / n;
  let speed = o.startSpeed ?? Math.abs(pl.v.x);
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const vEnd = last && !o.keepSpeed ? 0 : o.speed;
    const dur = Math.abs(len) / Math.max(0.55 * o.speed, (speed + vEnd) / 2);
    const t0 = pl.t;
    const hip = pl.p.x + len;
    // the trailing foot swings through and lands ahead of the hip (behind it when back-pedalling)
    const moveNear = dir > 0 ? pl.nearX <= pl.farX : pl.nearX >= pl.farX;
    const land = last && !o.keepSpeed ? hip + (moveNear ? 0.12 : -0.12) : hip + dir * Math.abs(len) * 0.3;
    const which = moveNear ? "near" : "far";
    const other = moveNear ? "far" : "near";
    const from = moveNear ? pl.nearX : pl.farX;
    const otherX = moveNear ? pl.farX : pl.nearX;
    pl.ground(which, t0, from, 0, 0.5);
    pl.ground(other, t0, otherX);
    pl.move(dur, { x: hip, y: o.height }, { x: dir * vEnd, y: 0 });
    pl.ground(which, t0 + dur * 0.5, (from + land) / 2, o.lift, 0.3);
    pl.ground(which, pl.t, land, 0, 0);
    pl.ground(other, pl.t, otherX, 0, last && !o.keepSpeed ? 0 : 0.4);
    const sw = i % 2 === 0 ? 1 : -1;
    pl.pose(t0 + dur * 0.5, { ln: o.lean, ...(o.swing ? { gx: 0.16 * sw * (moveNear ? 1 : -1), gy: -0.5 } : {}) });
    speed = vEnd;
  }
  if (!o.keepSpeed && (Math.abs(pl.nearX - (toX + 0.12)) > 0.03 || Math.abs(pl.farX - (toX - 0.12)) > 0.03)) {
    const t0 = pl.t;
    pl.plant(t0);
    pl.move(0.3, { x: toX, y: o.height });
    pl.ground("near", t0 + 0.15, (pl.nearX + toX + 0.12) / 2, 0.05);
    pl.ground("far", t0 + 0.15, (pl.farX + toX - 0.12) / 2, 0.05);
    pl.ground("near", pl.t, toX + 0.12);
    pl.ground("far", pl.t, toX - 0.12);
  }
}

/* ───────── the dribble: a push from the hand, a floor bounce (e = 0.75), back up to the hand ───────── */

const E_FLOOR = 0.72;

function solveDribble(t0: number, t1: number, H: number, P: number, ahead: number): Dribble {
  const tc = 0.14; // contact: the hand rides the ball up and pushes it back down
  const free = (u: number) => {
    const t1f = (-u + Math.sqrt(u * u + 2 * GRAV * (H - BALL_R))) / GRAV;
    const vb = E_FLOOR * (u + GRAV * t1f);
    const disc = vb * vb - 2 * GRAV * (H - BALL_R);
    if (disc < 0) return { tf: Infinity, t1f, vb, vUp: 0 };
    return { tf: t1f + (vb - Math.sqrt(disc)) / GRAV, t1f, vb, vUp: Math.sqrt(disc) };
  };
  let lo = 0, hi = 12;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (free(mid).tf > P - tc) lo = mid;
    else hi = mid;
  }
  const u = hi;
  const f = free(u);
  return { t0, t1, H, P: f.tf + tc, u, t1f: f.t1f, vb: f.vb, tf: f.tf, vUp: f.vUp, ahead };
}

/** Ball height in a dribble at time t (0 at the start of a push). */
function dribbleY(d: Dribble, t: number) {
  const tau = (t - d.t0) % d.P;
  if (tau < d.t1f) return d.H - d.u * tau - 0.5 * GRAV * tau * tau;
  if (tau < d.tf) {
    const s = tau - d.t1f;
    return BALL_R + d.vb * s - 0.5 * GRAV * s * s;
  }
  // in the hand: from H moving up at vUp to H moving down at u (a short cubic)
  const s = (tau - d.tf) / (d.P - d.tf);
  const T = d.P - d.tf;
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * d.H + (s3 - 2 * s2 + s) * T * d.vUp + (-2 * s3 + 3 * s2) * d.H + (s3 - s2) * T * -d.u;
}

/* ───────── the free ball ───────── */

type Sim = { path: V[]; made: boolean; madeT: number; rim: Event[]; net: Event[]; board: number };

function simulate(p0: V, v0: V, life: number, rand: () => number): Sim {
  const dt = 1 / 960;
  const path: V[] = [];
  const rim: Event[] = [];
  const net: Event[] = [];
  let made = false, madeT = -1, board = 0;
  let { x, y } = p0;
  let vx = v0.x, vy = v0.y;
  const pts = [{ x: RIM.x - RIM.r, y: RIM.y }, { x: RIM.x + RIM.r, y: RIM.y }];
  const steps = Math.round(life / dt);
  for (let i = 0; i < steps; i++) {
    const t = i * dt;
    if (i % 4 === 0) path.push({ x, y });
    const py = y;
    vy -= GRAV * dt;
    x += vx * dt;
    y += vy * dt;
    // rim: two small circles
    for (const c of pts) {
      const dx = x - c.x, dy = y - c.y;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + RIM.tube;
      if (d < min && d > 0) {
        const nx = dx / d, ny = dy / d;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          const tx = vx - vn * nx, ty = vy - vn * ny;
          const e = 0.45 + 0.1 * rand();
          vx = tx * 0.8 - e * vn * nx;
          vy = ty * 0.8 - e * vn * ny;
          rim.push({ t, s: Math.min(1.2, -vn / 3) });
        }
        x = c.x + nx * min;
        y = c.y + ny * min;
      }
    }
    // backboard face
    if (vx > 0 && x + BALL_R > BOARD.x && x < BOARD.x + BOARD.w && y > BOARD.y0 - BALL_R * 0.5 && y < BOARD.y1) {
      x = BOARD.x - BALL_R;
      vx = -vx * 0.65;
      vy *= 0.9;
      board++;
    }
    // pole
    if (vx > 0 && x + BALL_R > POLE.x && y < POLE.top) {
      x = POLE.x - BALL_R;
      vx = -vx * 0.5;
    }
    // through the hoop, and the net
    if (!made && py >= RIM.y && y < RIM.y && Math.abs(x - RIM.x) < RIM.r - 0.03) {
      made = true;
      madeT = t;
      net.push({ t, s: Math.min(1.6, Math.hypot(vx, vy) / 5) });
    }
    if (made && y < RIM.y && y > RIM.y - NET.depth) {
      const k = (RIM.y - y) / NET.depth;
      const half = lerp(RIM.r, NET.bottom, k) - BALL_R * 0.6;
      vx *= 1 - 7 * dt;
      vy *= 1 - 2.2 * dt;
      if (Math.abs(x - RIM.x) > half) {
        x = RIM.x + Math.sign(x - RIM.x) * half;
        vx *= -0.3;
      }
    }
    // floor
    if (y < BALL_R) {
      y = BALL_R;
      if (vy < 0) {
        vy = -vy * E_FLOOR;
        vx *= 0.9;
        if (made && Math.abs(vx) < 0.4) vx = -(0.3 + 0.5 * rand()); // backspin carries it back out
      }
      if (Math.abs(vy) < 0.35) vy = 0;
    }
    if (vy === 0 && y <= BALL_R + 1e-6) vx *= 1 - 0.6 * dt;
  }
  return { path, made, madeT, rim, net, board };
}

/** Velocity from p0 that reaches `to` descending at `entry` degrees below horizontal. */
function solveShot(p0: V, to: V, entry: number): V | null {
  const dx = to.x - p0.x;
  const dy = to.y - p0.y;
  const q = dy + dx * Math.tan(rad(entry));
  if (q <= 0 || dx <= 0) return null;
  const T = Math.sqrt((2 * q) / GRAV);
  return { x: dx / T, y: (dy + 0.5 * GRAV * T * T) / T };
}

/* ───────── shots ───────── */

type Rand = () => number;
const pick = <T,>(r: Rand, items: [T, number][]): T => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of items) if ((x -= w) <= 0) return v;
  return items[items.length - 1][0];
};

export type Force = { kind: Kind; make: boolean; startX?: number };

const RELAXED: Pose = { ln: 1, hd: 8, wx: 0.05, wy: -0.6, ha: -88, gx: 0.02, gy: -0.61, ga: -92, wl: 0 };

/** `room`: metres of court visible left of the rim centre, so every release is planned inside the frame. */
export function planShot(r: Rand, prev: Kind | null, fromX: number, force?: Force, room = VIEW.minLeft): Shot {
  const kind: Kind =
    force?.kind ??
    (prev !== "dunk" && r() < 0.45
      ? "dunk"
      : pick<Kind>(r, ([["mid", 0.3], ["deep", 0.25], ["fade", 0.25], ["layup", 0.2]] as [Kind, number][]).filter(([k]) => k !== prev)));
  // where each release happens, kept inside the frame (with room for the body behind it)
  const near = (a: number, b: number, margin: number) => -Math.min(lerp(a, b, r()), room - margin);
  // the dunk: a take-off 2.5-3 m out, timed so the slam comes 0.13 s after the top of the glide
  const dunkTO = near(2.5, 3.0, 0.7);
  const vT = { x: (-0.55 - dunkTO) / (4.45 / GRAV + 0.13), y: 4.45 }; // a one-metre rise
  const vRun = Math.max(3.4, vT.x);
  const plantRoot = dunkTO - (0.115 * (vRun + vT.x)) / 2;
  const runTo = plantRoot - 1.1;
  // the layup: a take-off 2.0-2.5 m out after a short drive in from the left
  const layTO = near(2.0, 2.5, 0.6);
  const start: Record<Kind, number> = {
    dunk: runTo - 1.0,
    layup: layTO - 0.35 - 0.85 - 0.5 - 1.1,
    mid: near(1.6, 2.8, 0.55),
    fade: near(1.6, 2.6, 0.85), // it drifts back in the air
    deep: near(3.0, 3.4, 0.5),
  };
  const startX = force?.startX ?? start[kind];
  const makeRate = { dunk: 1, mid: 0.42, deep: 0.3, fade: 0.36, layup: 0.55 }[kind];
  const wantMake = force ? force.make : r() < makeRate;

  const pl = new Plan(fromX);
  pl.pose(0, { ...RELAXED, bx: 0.1, by: 0.06, bo: 0, po: 1 });
  pl.plant(0);

  // move to the start spot: walk, back-pedal, or (from far away) fade out and back in there
  const dist = startX - fromX;
  if (Math.abs(dist) > 2.2) {
    pl.pose(0.05, { po: 1 });
    pl.pose(0.4, { po: 0 });
    pl.move(0.45, { x: fromX, y: STAND });
    pl.plant(0.45);
    pl.move(0.02, { x: startX, y: STAND });
    pl.nearX = startX + 0.12;
    pl.farX = startX - 0.12;
    pl.ground("near", pl.t, pl.nearX);
    pl.ground("far", pl.t, pl.farX);
    pl.pose(pl.t + 0.05, { po: 0 });
    pl.pose(pl.t + 0.45, { po: 1 });
    pl.move(0.45, { x: startX, y: STAND });
    pl.plant(pl.t);
  } else if (Math.abs(dist) > 0.1) {
    stride(pl, startX, { speed: dist > 0 ? 1.7 : 1.4, step: 0.7, lift: 0.08, height: STAND, lean: dist > 0 ? 6 : 0, swing: true, startSpeed: 0 });
  }
  pl.pose(pl.t, { ...RELAXED });

  // the new ball comes into his hands
  const tb = pl.t;
  pl.pose(tb, { bo: 0, wx: 0.2, wy: -0.32, ha: 20, gx: 0.22, gy: -0.28, ga: 150, bx: 0.12, by: 0.08, ln: 4, hd: 10 });
  pl.pose(tb + 0.35, { bo: 1 });
  pl.move(0.35, { x: startX, y: STAND - 0.03 });
  pl.plant(pl.t);

  let release = 0;
  let releaseV: V = ZERO;
  let entry = 50;
  let aim: V = { x: RIM.x, y: RIM.y };
  let slam = false;
  let grip: V = { x: RIM.x - RIM.r + 0.02, y: RIM.y + 0.03 };

  if (kind === "mid" || kind === "deep" || kind === "fade") {
    // a few dribbles in place, eyes on the rim
    const d0 = pl.t + 0.05;
    const n = kind === "deep" ? 3 : 2;
    const dr = solveDribble(d0, d0 + n * 0.52, 0.95, 0.52, 0.4);
    const d1 = d0 + n * dr.P;
    dr.t1 = d1;
    pl.ball.push({ t0: tb, t1: d0, mode: "hand" }, { t0: d0, t1: d1, mode: "dribble", dribble: dr });
    pl.pose(d0, { bx: 0.04, by: -0.14, gx: 0.12, gy: -0.5, ga: -80, ln: 8, hd: 12 });
    pl.move(d1 - pl.t, { x: startX, y: STAND - 0.06 });
    pl.plant(d1);
    // gather into the shot pocket
    const g = d1;
    pl.pose(g, { bx: 0.04, by: -0.14, wx: 0.36, wy: -0.42, ha: 10 });
    pl.ball.push({ t0: g, t1: Infinity, mode: "hand" });
    pl.pose(g + 0.2, { wx: 0.2, wy: -0.3, ha: 25, gx: 0.22, gy: -0.27, ga: 150, bx: 0.11, by: 0.08, ln: 8, hd: 14 });
    pl.move(0.2, { x: startX, y: STAND - 0.06 });
    pl.plant(pl.t);
    if (kind === "fade") {
      // a jab step to create space
      const t0 = pl.t;
      const nx0 = startX + 0.12;
      pl.ground("near", t0, nx0);
      pl.ground("far", t0, startX - 0.12);
      pl.move(0.22, { x: startX + 0.08, y: STAND - 0.1 });
      pl.ground("near", t0 + 0.11, nx0 + 0.19, 0.07);
      pl.ground("near", t0 + 0.22, nx0 + 0.38);
      pl.pose(t0 + 0.22, { ln: 18, hd: 10 });
      pl.move(0.22, { x: startX, y: STAND - 0.05 });
      pl.ground("near", t0 + 0.33, nx0 + 0.19, 0.07);
      pl.ground("near", t0 + 0.44, nx0);
      pl.ground("far", t0 + 0.44, startX - 0.12);
      pl.pose(t0 + 0.44, { ln: 8, hd: 14 });
    }
    // load: hips back and down, knees over toes, ball low
    const dip = { mid: 0.2, deep: 0.26, fade: 0.2 }[kind];
    pl.plant(pl.t);
    pl.move(0.3, { x: startX - 0.03, y: STAND - dip });
    pl.plant(pl.t);
    pl.pose(pl.t, { ln: 17, hd: 14, wx: 0.24, wy: -0.42, gx: 0.26, gy: -0.4, ha: 25 });
    // drive up: the push ends at the take-off velocity
    const h = { mid: 0.5, deep: 0.32, fade: 0.5 }[kind];
    const vx = { mid: 0, deep: 0.35, fade: -1.05 }[kind];
    const vy = Math.sqrt(2 * GRAV * h);
    const tk = pl.t + 0.2;
    pl.ground("near", tk, pl.nearX, 0, 0.9);
    pl.ground("far", tk, pl.farX, 0, 0.9);
    pl.move(0.2, { x: startX + vx * 0.06, y: 1.13 }, { x: vx, y: vy });
    const lean = { mid: 3, deep: 5, fade: -8 }[kind];
    pl.pose(tk, { ln: lean, hd: 26, wx: 0.12, wy: 0.4, ha: 100, gx: 0.2, gy: 0.33, ga: 120, bx: 0.02, by: 0.13 });
    const T = pl.fly({ x: vx, y: vy }, { landY: 1.13 });
    const tl = pl.t;
    release = tk + vy / GRAV - { mid: 0.04, deep: 0.1, fade: 0 }[kind];
    const relW = { mid: { x: 0.24, y: 0.64 }, deep: { x: 0.28, y: 0.6 }, fade: { x: 0.14, y: 0.68 } }[kind];
    pl.pose(release, { ln: kind === "fade" ? -17 : lean, wx: relW.x, wy: relW.y, ha: 72, gx: 0.24, gy: 0.4, ga: 100, bx: 0.03, by: 0.12, hd: 22 });
    pl.pose(release + 0.12, { ha: -40, wx: relW.x + 0.03, wy: relW.y - 0.02, gx: 0.26, gy: 0.16, ga: 60 });
    // legs in the air: hanging, toes down; the fadeaway kicks the near leg out for balance
    pl.air("near", tk + 0.08, 0.06, -0.98, -45);
    pl.air("far", tk + 0.08, -0.08, -0.98, -50);
    if (kind === "fade") pl.air("near", release, 0.4, -0.74, -10);
    else pl.air("near", release, 0.08, -0.97, -45);
    pl.air("far", release, -0.1, -0.98, -50);
    pl.air("near", tl - 0.05, 0.12, -1.0, -25);
    pl.air("far", tl - 0.05, -0.12, -1.0, -28);
    // land: toes first, knees absorb, settle
    const lx = pl.p.x;
    pl.ground("near", tl, lx + 0.12, 0, 0.3);
    pl.ground("far", tl, lx - 0.12, 0, 0.3);
    pl.move(0.22, { x: lx + vx * 0.06, y: 0.88 });
    pl.ground("near", pl.t, lx + 0.12);
    pl.ground("far", pl.t, lx - 0.12);
    pl.move(0.4, { x: lx + vx * 0.06, y: STAND });
    pl.plant(pl.t);
    const hold = kind === "fade" ? 1.0 : 0.55;
    pl.pose(tl + 0.1, { ln: kind === "fade" ? -6 : 6, wx: relW.x + 0.03, wy: relW.y - 0.03, ha: -40 });
    pl.pose(tl + hold, { ln: 2, hd: 12, wx: relW.x + 0.02, wy: relW.y - 0.05, ha: -42, gx: 0.06, gy: -0.58, ga: -90 });
    pl.pose(tl + hold + 0.5, { wx: 0.3, wy: -0.1, ha: -30 });
    pl.pose(tl + hold + 0.9, { ...RELAXED });
    entry = { mid: 50, deep: 46, fade: 52 }[kind];
    void T;
  } else if (kind === "layup") {
    // the drive in from the left with the dribble, a two-step gather and a cradle finger roll
    pl.ball.push({ t0: tb, t1: Infinity, mode: "hand" });
    pl.pose(pl.t, { wx: 0.18, wy: -0.4, ha: -20, gx: 0.2, gy: -0.36, ga: 150, bx: 0.1, by: 0.05, ln: 16, hd: 10 });
    pl.move(0.3, { x: startX, y: 0.94 });
    pl.plant(pl.t);
    const xtk = layTO;
    const xg2 = xtk - 0.35;
    const xg1 = xg2 - 0.85;
    const runEnd = xg1 - 0.5;
    const d0 = pl.t;
    pl.pose(d0, { bx: 0.04, by: -0.14, ln: 14, hd: 12 });
    stride(pl, runEnd, { speed: 4.2, step: 1.3, lift: 0.22, height: 0.98, lean: 14, swing: true, startSpeed: 0, keepSpeed: true });
    const d1 = pl.t;
    if (d1 - d0 > 0.28) {
      const nDr = Math.max(1, Math.round((d1 - d0) / 0.42));
      const dr = solveDribble(d0, d1, 0.85, (d1 - d0) / nDr, 0.5);
      dr.t1 = d0 + nDr * dr.P;
      pl.ball.push({ t0: d0, t1: dr.t1, mode: "dribble", dribble: dr }, { t0: dr.t1, t1: Infinity, mode: "hand" });
    }
    pl.pose(d1, { bx: 0.04, by: -0.14 });
    // two-step: right foot, then left, the last step long and low; ball gathered into both hands
    const t1 = pl.t;
    pl.ground("near", t1, pl.nearX, 0, 0.4);
    pl.ground("far", t1, pl.farX, 0, 0.5);
    pl.move(0.12, { x: xg1, y: 0.96 }, { x: 3.6, y: 0 });
    pl.ground("near", t1 + 0.06, (pl.nearX + xg1 + 0.25) / 2, 0.14, 0.2);
    pl.ground("near", pl.t, xg1 + 0.25);
    pl.pose(pl.t + 0.05, { wx: 0.18, wy: -0.25, ha: 10, gx: 0.22, gy: -0.22, ga: 150, bx: 0.08, by: 0.08, ln: 12 });
    const t2 = pl.t;
    pl.ground("far", t2, pl.farX, 0, 0.4);
    pl.ground("near", t2, pl.nearX);
    pl.move(0.26, { x: xg2, y: 0.94 }, { x: 3.0, y: 0 });
    pl.ground("far", t2 + 0.13, (pl.farX + xg2 + 0.25) / 2, 0.14, 0.2);
    pl.ground("far", pl.t, xg2 + 0.25);
    pl.ground("near", pl.t, pl.nearX, 0, 0.6);
    // take-off from the left foot, right knee drives up, ball cradled up in the right hand
    const tk = pl.t + 0.12;
    pl.ground("far", tk, xg2 + 0.25, 0, 0.9);
    pl.move(0.12, { x: xtk, y: 1.12 }, { x: 3.4, y: 3.6 });
    pl.air("near", tk, 0.15, -0.7, -20);
    pl.pose(tk, { ln: 4, hd: 22, wx: 0.2, wy: 0.05, ha: 40, bx: 0.03, by: 0.12, gx: 0.3, gy: 0.0, ga: 60 });
    const T = pl.fly({ x: 3.4, y: 3.6 }, { landY: 1.12 });
    release = tk + 0.34;
    pl.pose(release, { wx: 0.12, wy: 0.66, ha: 80, bx: 0.02, by: 0.14, hd: 26 });
    pl.pose(release + 0.14, { wx: 0.26, wy: 0.6, ha: 30 });
    pl.air("near", tk + 0.14, 0.32, -0.48, -15);
    pl.air("far", tk + 0.14, -0.22, -0.94, -55);
    pl.air("near", release + 0.1, 0.3, -0.52, -15);
    pl.air("far", release + 0.1, -0.2, -0.95, -50);
    const tl = tk + T;
    pl.air("near", tl - 0.06, 0.12, -1.0, -25);
    pl.air("far", tl - 0.06, -0.12, -1.0, -28);
    const lx = pl.p.x;
    pl.ground("near", tl, lx + 0.12, 0, 0.3);
    pl.ground("far", tl, lx - 0.12, 0, 0.3);
    pl.move(0.24, { x: lx + 0.25, y: 0.88 }, ZERO);
    pl.ground("near", pl.t, lx + 0.37);
    pl.ground("far", pl.t, lx + 0.13);
    pl.move(0.45, { x: lx + 0.25, y: STAND });
    pl.plant(pl.t);
    pl.pose(tl + 0.2, { wx: 0.24, wy: 0.2, ha: 10, gx: 0.12, gy: -0.4, ln: 4 });
    pl.pose(tl + 0.9, { ...RELAXED });
    entry = 42;
    aim = { x: RIM.x - 0.02, y: RIM.y };
  } else {
    // the dunk: from beyond the free-throw line
    slam = true;
    pl.ball.push({ t0: tb, t1: Infinity, mode: "hand" });
    // ball palmed at the hip in the right hand, eyes up at the rim, a little bounce in the knees
    const t0 = pl.t;
    pl.pose(t0 + 0.2, { wx: 0.12, wy: -0.5, ha: -40, bx: 0.1, by: 0.07, gx: 0.06, gy: -0.56, ga: -95, ln: 6, hd: 16 });
    pl.move(0.3, { x: startX, y: STAND - 0.08 });
    pl.plant(pl.t);
    pl.move(0.3, { x: startX, y: STAND - 0.03 });
    pl.plant(pl.t);
    pl.move(0.25, { x: startX - 0.04, y: STAND - 0.12 });
    pl.plant(pl.t);
    // the run-up (in from the left edge): a burst of strides, then the long penultimate and the plant
    const takeoff = dunkTO;
    stride(pl, runTo, { speed: vRun, step: 0.9, lift: 0.24, height: 0.98, lean: 13, swing: true, startSpeed: 0, keepSpeed: true });
    // penultimate step (right foot), long and low
    const tp = pl.t;
    pl.ground("near", tp, pl.nearX, 0, 0.5);
    pl.ground("far", tp, pl.farX, 0, 0.6);
    pl.move(0.7 / vRun, { x: plantRoot - 0.4, y: 0.93 }, { x: vRun, y: -0.1 });
    pl.ground("near", tp + 0.35 / vRun, (pl.nearX + plantRoot - 0.25) / 2, 0.24, 0.2);
    pl.ground("near", pl.t, plantRoot - 0.25);
    pl.ground("far", pl.t - 0.05, pl.farX, 0.05, 0.9);
    // plant (left foot) ahead of the hips, then the push
    const tq = pl.t;
    pl.ground("far", tq, pl.farX, 0.1, 0.6);
    pl.move(0.4 / vRun, { x: plantRoot, y: 0.95 }, { x: vRun, y: -0.2 });
    pl.ground("far", tq + 0.04, (pl.farX + plantRoot + 0.38) / 2, 0.12, 0.1);
    pl.ground("far", pl.t, plantRoot + 0.38);
    pl.ground("near", pl.t, pl.nearX, 0, 0.8);
    pl.pose(pl.t, { ln: 4, hd: 18, wx: 0.24, wy: -0.4, ha: -10, gx: -0.2, gy: -0.45, ga: -110 });
    const tk = pl.t + 0.115;
    pl.ground("far", tk, plantRoot + 0.38, 0, 0.95);
    pl.move(0.115, { x: takeoff, y: 1.15 }, vT);
    pl.air("near", tk, 0.3, -0.5, -20);
    pl.pose(tk, { ln: 0, hd: 20, wx: 0.3, wy: 0.1, ha: 30, bx: 0.1, by: 0.08, gx: -0.25, gy: -0.1, ga: 200 });
    // in the air: the split, the ball reaching forward, the other arm out behind; a beat at the top
    const peak = tk + vT.y / GRAV;
    const ts = peak + 0.13;
    pl.fly(vT, { dur: ts - tk });
    pl.air("near", tk + 0.14, 0.44, -0.5, -10);
    pl.air("far", tk + 0.14, -0.52, -0.72, -70);
    pl.pose(tk + 0.16, { wx: 0.42, wy: 0.32, ha: 40, gx: -0.42, gy: 0.06, ga: 190, ln: -2 });
    pl.air("near", peak, 0.5, -0.6, -12);
    pl.air("far", peak, -0.6, -0.55, -80);
    pl.pose(peak, { wx: 0.56, wy: 0.44, ha: 42, gx: -0.5, gy: 0.18, ga: 185, ln: -4, hd: 12 });
    // the slam: the arm comes over the rim and presses the ball down through it
    // the ball sits in the palm at the end of the reach: the wrist aims 0.15 m short of the ball, along the arm
    const reachTo = (t: number, lean: number, ball: V, ha: number, extra: Pose) => {
      const sh = pl.shoulderAt(t, lean);
      const d = Math.hypot(ball.x - sh.x, ball.y - sh.y) || 1;
      const u = { x: (ball.x - sh.x) / d, y: (ball.y - sh.y) / d };
      pl.pose(t, { ln: lean, wx: ball.x - 0.15 * u.x - sh.x, wy: ball.y - 0.15 * u.y - sh.y, bx: 0.15 * u.x, by: 0.15 * u.y, ha, ...extra });
    };
    reachTo(ts - 0.07, 6, { x: RIM.x, y: RIM.y + 0.27 }, 55, { gx: -0.3, gy: 0.0, ga: 200 });
    reachTo(ts, 10, { x: RIM.x + 0.03, y: RIM.y + 0.07 }, -50, { hd: 4 });
    pl.pose(ts, { wl: 0 });
    pl.air("near", ts, 0.35, -0.75, -20);
    pl.air("far", ts, -0.35, -0.7, -60);
    release = ts;
    releaseV = { x: 0.35, y: -4.2 };
    // the hang: the hand grips the front of the rim, the body swings under it, then lets go
    grip = { x: RIM.x - RIM.r + 0.02, y: RIM.y + 0.03 };
    pl.pose(ts + 0.07, { wl: 1, ha: 80 });
    pl.move(0.28, { x: -0.3, y: 1.86 }, { x: 0.4, y: -0.15 });
    pl.air("near", pl.t, 0.25, -0.9, -40);
    pl.air("far", pl.t, 0.05, -0.95, -45);
    pl.pose(pl.t, { ln: -4, gx: 0.1, gy: -0.3, ga: -60, hd: 0 });
    pl.move(0.32, { x: -0.36, y: 1.88 }, ZERO);
    pl.air("near", pl.t, 0.12, -0.96, -35);
    pl.air("far", pl.t, -0.05, -0.97, -40);
    pl.pose(pl.t, { ln: 2, wl: 1 });
    pl.pose(pl.t + 0.1, { wl: 0, wx: 0.1, wy: 0.4, ha: 60 });
    const tdrop = pl.t;
    pl.fly(ZERO, { landY: 1.1 });
    const tl = pl.t;
    pl.air("near", tl - 0.05, 0.12, -1.0, -25);
    pl.air("far", tl - 0.05, -0.12, -1.0, -28);
    const lx = pl.p.x;
    pl.ground("near", tl, lx + 0.12, 0, 0.3);
    pl.ground("far", tl, lx - 0.12, 0, 0.3);
    pl.move(0.26, { x: lx, y: 0.84 });
    pl.ground("near", pl.t, lx + 0.12);
    pl.ground("far", pl.t, lx - 0.12);
    pl.move(0.5, { x: lx, y: STAND });
    pl.plant(pl.t);
    pl.pose(tl, { wx: 0.25, wy: -0.1, ha: -20, gx: 0.1, gy: -0.4, ga: -80, ln: 8, hd: 2 });
    pl.pose(tl + 0.9, { ...RELAXED });
    void tdrop;
  }

  const tracks = tracksOf(pl.keys);
  const feetTracks = (keys: FootKey[]) => {
    const s = [...keys].sort((a, b) => a.t - b.t);
    const mk = (f: (k: FootKey) => number) => {
      const pts: [number, number][] = [];
      for (const k of s) {
        if (pts.length && Math.abs(pts[pts.length - 1][0] - k.t) < 1e-6) pts[pts.length - 1][1] = f(k);
        else pts.push([k.t, f(k)]);
      }
      return new Track(pts);
    };
    return { x: mk((k) => k.x), y: mk((k) => k.y), a: mk((k) => k.a) };
  };
  const proto: Shot = {
    kind, made: wantMake, dur: 0, endX: pl.p.x, segs: pl.segs, tracks,
    feet: { near: feetTracks(pl.near), far: feetTracks(pl.far) },
    ball: pl.ball, release, path: [], net: [], rim: [], grip, guide: null,
  };

  // the ball after it leaves the hands
  const b0 = heldBall(proto, release, bodyAt(proto, release));
  let sim: Sim;
  let guide: Shot["guide"] = null;
  if (slam) {
    sim = simulate(b0, releaseV, 2.6, r);
    sim.rim.unshift({ t: 0.03, s: 1.5 });
  } else {
    // candidate aims and arcs, tried in a seeded order until one gives the wanted outcome
    const cands: { to: V; entry: number }[] = [];
    if (wantMake) {
      cands.push({ to: aim, entry });
      for (let i = 0; i < 6; i++) cands.push({ to: { x: aim.x + 0.06 + 0.04 * i, y: aim.y }, entry: entry - 2 + i }); // rattles in
      for (let i = 0; i < 8; i++) cands.push({ to: { x: BOARD.x - BALL_R, y: RIM.y + 0.18 + 0.04 * i }, entry: 30 + 3 * i }); // off the glass
    } else {
      const err = () => (r() < 0.5 ? -1 : 1) * (0.2 + 0.14 * r());
      for (let i = 0; i < 12; i++) cands.push({ to: { x: aim.x + err(), y: aim.y }, entry: entry - 4 + 8 * r() });
    }
    // shuffle a little so makes are not always swishes
    if (wantMake && r() < 0.45) cands.push(cands.shift() as { to: V; entry: number });
    sim = simulate(b0, ZERO, 0.01, r);
    for (const c of cands) {
      const v = solveShot(b0, c.to, c.entry);
      if (!v) continue;
      const s = simulate(b0, v, 2.8, r);
      if (s.made === wantMake) {
        sim = s;
        releaseV = v;
        break;
      }
      sim = s;
      releaseV = v;
    }
    if (kind !== "layup" && releaseV.y > 0) {
      const tUp = releaseV.y / GRAV;
      guide = { at: { x: b0.x + releaseV.x * tUp, y: b0.y + releaseV.y * tUp - 0.5 * GRAV * tUp * tUp }, t0: release + tUp * 0.45, t1: release + tUp * 2 + 0.3 };
    }
  }

  const end = Math.max(pl.t + 0.3, release + Math.min(2.6, sim.path.length / 240));
  // the ball fades as it rolls away, before the next shot
  const fadeAt = release + sim.path.length / 240 - 0.5;
  pl.pose(Math.min(fadeAt, end - 0.45), { bo: 1 });
  pl.pose(Math.min(fadeAt + 0.4, end - 0.05), { bo: 0 });
  return {
    ...proto,
    tracks: tracksOf(pl.keys),
    made: sim.made,
    dur: end,
    path: sim.path,
    net: sim.net.map((e) => ({ t: release + e.t, s: e.s })),
    rim: sim.rim.map((e) => ({ t: release + e.t, s: e.s })),
    guide,
  };
}

/* ───────── evaluating a shot at time t ───────── */

export type Body = {
  root: V; rootV: V; air: boolean; opacity: number;
  hip: V; shoulder: V; farShoulder: V; neck: V; head: V; lean: number; headAngle: number;
  nearKnee: V; nearCalf: V; nearAnkle: V; nearFoot: number; farKnee: V; farCalf: V; farAnkle: V; farFoot: number;
  nearElbow: V; nearWrist: V; nearHand: number; farElbow: V; farWrist: V; farHand: number;
};

function reach(a: V, b: V, l1: number, l2: number, side: 1 | -1): { mid: V; end: V } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const full = Math.hypot(dx, dy) || 1e-6;
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(full, l1 + l2 - 0.002));
  const ang = Math.atan2(dy, dx) + side * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return { mid: { x: a.x + l1 * Math.cos(ang), y: a.y + l1 * Math.sin(ang) }, end: { x: a.x + (dx * d) / full, y: a.y + (dy * d) / full } };
}

function dribbleAt(shot: Shot, t: number): Dribble | null {
  for (const b of shot.ball) if (b.mode === "dribble" && b.dribble && t >= b.t0 && t < b.t1) return b.dribble;
  return null;
}

export function bodyAt(shot: Shot, t: number): Body {
  const k = {} as Record<Ch, number>;
  for (const ch of CHS) k[ch] = shot.tracks[ch].at(t);
  const { p: root, v: rootV } = rootAt(shot.segs, t);
  const seg = shot.segs.find((s) => t >= s.t0 && t <= s.t1);
  const lean = -rad(k.ln);
  const hip = root;
  const shoulder = rot(hip, lean, SHOULDER);
  const farShoulder = { x: shoulder.x - 0.04, y: shoulder.y - 0.01 };
  const neck = rot(hip, lean, NECK);
  const headAngle = lean + rad(k.hd);
  const head = rot(neck, headAngle, { x: 0.025, y: 0.22 });

  const foot = (f: Shot["feet"]["near"]) => ({ ankle: { x: f.x.at(t), y: f.y.at(t) }, angle: f.a.at(t) });
  const nf = foot(shot.feet.near);
  const ff = foot(shot.feet.far);
  const leg = (ankle: V) => {
    const { mid: knee, end } = reach(hip, ankle, BODY.thigh, BODY.shin, 1);
    const dx = end.x - knee.x;
    const dy = end.y - knee.y;
    const L = Math.hypot(dx, dy) || 1;
    // the calf bulges behind the shin
    const calf = { x: knee.x + dx * 0.3 + (dy / L) * 0.012 * -1, y: knee.y + dy * 0.3 + (dx / L) * 0.012 };
    return { knee, calf, ankle: end };
  };
  const nl = leg(nf.ankle);
  const fl = leg(ff.ankle);

  // the shooting hand: posed, or riding the dribble, or locked on the rim
  let w = { x: shoulder.x + k.wx, y: shoulder.y + k.wy };
  // riding the dribble, eased in and out over 0.15 s either side so the hand never jumps
  for (const b of shot.ball) {
    const d = b.dribble;
    if (b.mode !== "dribble" || !d || t < d.t0 - 0.15 || t > d.t1 + 0.15) continue;
    const tc = clamp(t, d.t0, d.t1 - 1e-6);
    const by = tc >= d.t1 - 1e-5 ? d.H : dribbleY(d, tc);
    const hand = { x: root.x + d.ahead - 0.04, y: clamp(by + 0.14, d.H - 0.08, d.H + 0.2) };
    const wgt = t < d.t0 ? smooth(d.t0 - 0.15, d.t0, t) : t > d.t1 ? 1 - smooth(d.t1, d.t1 + 0.15, t) : 1;
    w = { x: lerp(w.x, hand.x, wgt), y: lerp(w.y, hand.y, wgt) };
  }
  if (k.wl > 0.001) w = { x: lerp(w.x, shot.grip.x, k.wl), y: lerp(w.y, shot.grip.y, k.wl) };
  const near = reach(shoulder, w, BODY.upper, BODY.fore, -1);
  const far = reach(farShoulder, { x: farShoulder.x + k.gx, y: farShoulder.y + k.gy }, BODY.upper, BODY.fore, -1);
  return {
    root, rootV, air: !!seg?.air, opacity: clamp(k.po),
    hip, shoulder, farShoulder, neck, head, lean, headAngle,
    nearKnee: nl.knee, nearCalf: nl.calf, nearAnkle: nl.ankle, nearFoot: nf.angle,
    farKnee: fl.knee, farCalf: fl.calf, farAnkle: fl.ankle, farFoot: ff.angle,
    nearElbow: near.mid, nearWrist: near.end, nearHand: rad(k.ha),
    farElbow: far.mid, farWrist: far.end, farHand: rad(k.ga),
  };
}

function heldBall(shot: Shot, t: number, body: Body): V {
  const dr = dribbleAt(shot, t);
  if (dr) return { x: body.root.x + dr.ahead, y: dribbleY(dr, t) };
  return { x: body.nearWrist.x + shot.tracks.bx.at(t), y: body.nearWrist.y + shot.tracks.by.at(t) };
}

export function ballAt(shot: Shot, t: number, body: Body): { p: V; opacity: number; free: boolean } {
  const opacity = clamp(shot.tracks.bo.at(t));
  if (t < shot.release) return { p: heldBall(shot, t, body), opacity, free: false };
  const i = Math.min(shot.path.length - 1, Math.max(0, Math.round((t - shot.release) * 240)));
  return { p: shot.path[i] ?? heldBall(shot, t, body), opacity, free: true };
}

/** The net, swung and stretched by the ball through it: skew (radians) and stretch. */
export function netAt(shot: Shot, t: number): { skew: number; stretch: number } {
  let skew = 0;
  let stretch = 1;
  for (const e of [...shot.net, ...shot.rim.map((r) => ({ t: r.t, s: r.s * 0.5 }))]) {
    const tau = t - e.t;
    if (tau <= 0 || tau >= 2.5) continue;
    const env = Math.exp(-3.2 * tau) * e.s;
    skew += rad(9 * env * Math.sin(2 * Math.PI * 1.3 * tau));
    stretch += 0.2 * env * Math.sin(2 * Math.PI * 1.7 * tau);
  }
  return { skew, stretch };
}

/** The rim's shake after a contact or a slam: a vertical offset, metres. */
export function rimAt(shot: Shot, t: number): number {
  let dy = 0;
  for (const e of shot.rim) {
    const tau = t - e.t;
    if (tau <= 0 || tau >= 1.4) continue;
    dy += 0.022 * e.s * Math.exp(-5 * tau) * Math.sin(2 * Math.PI * 7 * tau);
  }
  return dy;
}

export function guideAt(shot: Shot, t: number): { alpha: number; at: V } | null {
  const g = shot.guide;
  if (!g) return null;
  const alpha = smooth(g.t0, g.t0 + 0.25, t) * (1 - smooth(g.t1, g.t1 + 0.35, t));
  return alpha > 0.01 ? { alpha, at: g.at } : null;
}

/** The still frame: the dunk at the top of the glide, just before the slam. */
export const STILL = (() => {
  const shot = planShot(() => 0.5, null, -4, { kind: "dunk", make: true });
  return { shot, t: shot.release - 0.1 };
})();
