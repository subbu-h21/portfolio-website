"use client";

import { useEffect, useRef, useState } from "react";
import {
  EDGES, EXTENT, NODES, createBrain, project, pulseProgress, step, stillBrain, viewAt, type Brain, type View,
} from "./brainNetwork";

/**
 * The About plate: a brain made only of nodes and links, in 3D, turning slowly.
 * No outline: the shape (two hemispheres with the fissure between them, temporal
 * lobes, cerebellum, brain stem) comes from the node cloud itself. Nearer nodes
 * are larger and brighter, farther ones smaller and dimmer. Signals spread through
 * it in cascades, lighting nodes and running along links in one cool signal colour.
 *
 * Drawn on a canvas, only while on screen and playing. Under reduced motion one
 * still frame (no turning). With scripting off, the same still frame as SVG.
 */

const LABEL = "A brain made of a network of nodes, turning slowly, lighting up as signals pass through it";
const FILL = 0.94; // share of the box the brain may use at its widest, over a full turn

type Pt = { x: number; y: number; n: number };

export function NeuralBrain() {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [motion, setMotion] = useState(false);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    playingRef.current = playing;
    kickRef.current();
  }, [playing]);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!frame || !canvas || !ctx) return;

    const css = getComputedStyle(document.documentElement);
    const paper = css.getPropertyValue("--color-paper").trim() || "white";
    const signal = css.getPropertyValue("--color-signal-cool").trim() || paper;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMotion(!still);

    const brain: Brain = still ? stillBrain() : createBrain(Math.floor(Math.random() * 1e9));
    const pts: Pt[] = NODES.map(() => ({ x: 0, y: 0, n: 0 }));
    const order = NODES.map((_, i) => i);
    let W = 0, H = 0, dpr = 1, s = 1;
    let clock = 0;
    let raf = 0, last = 0, onScreen = false, disposed = false;

    const draw = () => {
      const view: View = viewAt(clock, still);
      const cx = W / 2;
      const cy = H / 2;
      for (let i = 0; i < NODES.length; i++) {
        const p = project(NODES[i], view, pts[i]);
        p.x = cx + p.x * s;
        p.y = cy + p.y * s;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";

      // links: hairlines that fade with depth, brighter for a moment after a signal
      ctx.lineWidth = 1;
      ctx.strokeStyle = paper;
      for (let e = 0; e < EDGES.length; e++) {
        const a = pts[EDGES[e][0]], b = pts[EDGES[e][1]];
        const n = (a.n + b.n) / 2;
        ctx.globalAlpha = 0.04 + 0.16 * n;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.strokeStyle = signal;
      for (let e = 0; e < EDGES.length; e++) {
        const g = brain.edge[e];
        if (g < 0.03) continue;
        const a = pts[EDGES[e][0]], b = pts[EDGES[e][1]];
        ctx.globalAlpha = g * (0.15 + 0.4 * (a.n + b.n) / 2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // signals in flight: a short bright stroke running along the link
      ctx.lineWidth = 1.6;
      for (const p of brain.pulses) {
        const t = pulseProgress(brain, p);
        if (t < 0) continue;
        const a = pts[p.from], b = pts[p.to];
        const t0 = Math.max(0, t - 0.4);
        ctx.globalAlpha = (0.4 + 0.6 * Math.min(1, p.energy)) * (0.45 + 0.55 * (a.n + b.n) / 2);
        ctx.beginPath();
        ctx.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0);
        ctx.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
        ctx.stroke();
      }

      // nodes, back to front: size and brightness by nearness; firing ones grow and take the signal colour
      order.sort((i, j) => pts[i].n - pts[j].n);
      for (const i of order) {
        const p = pts[i];
        const a = brain.act[i];
        const r = (0.9 + 1.5 * p.n) * (1 + 0.7 * a);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = paper;
        ctx.globalAlpha = 0.16 + 0.5 * p.n;
        ctx.fill();
        if (a > 0.04) {
          ctx.fillStyle = signal;
          ctx.globalAlpha = Math.min(1, a * 1.1) * (0.5 + 0.5 * p.n);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const layout = () => {
      W = frame.clientWidth;
      H = frame.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      // fitted to the widest the brain ever gets over a full turn, so nothing leaves the box; a node's radius of margin
      s = Math.min(((W / 2) * FILL - 3) / EXTENT.x, ((H / 2) * FILL - 3) / EXTENT.y);
      draw();
    };

    const running = () => !still && playingRef.current && onScreen && !document.hidden;
    const tick = (now: number) => {
      raf = 0;
      if (disposed || !running()) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      step(brain, dt);
      draw();
      raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (disposed || raf || !running()) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    kickRef.current = kick;

    const ro = new ResizeObserver(layout);
    ro.observe(frame);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      kick();
    });
    io.observe(frame);
    document.addEventListener("visibilitychange", kick);
    layout();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", kick);
      kickRef.current = () => {};
    };
  }, []);

  return (
    <figure className="plate">
      <div className="plate__frame neural" ref={frameRef} role="img" aria-label={LABEL}>
        <canvas ref={canvasRef} className="neural__canvas" aria-hidden="true" />
        <noscript>
          <NeuralStill />
        </noscript>
      </div>
      <div className="plate__bar">
        {motion && (
          <button
            type="button"
            className="btn btn--sm plate__toggle"
            onClick={() => setPlaying((p) => !p)}
            aria-pressed={!playing}
          >
            {playing ? "Pause motion" : "Play motion"}
          </button>
        )}
      </div>
    </figure>
  );
}

/** The still frame as plain SVG, for visitors without scripting: same view, same nodes and signals. */
function NeuralStill() {
  const b = stillBrain();
  const view = viewAt(0, true);
  const W = 400;
  const H = 500;
  const s = Math.min(((W / 2) * FILL - 3) / EXTENT.x, ((H / 2) * FILL - 3) / EXTENT.y);
  const pts = NODES.map((p) => {
    const q = project(p, view, { x: 0, y: 0, n: 0 });
    return { x: W / 2 + q.x * s, y: H / 2 + q.y * s, n: q.n };
  });
  const f = (v: number) => v.toFixed(1);
  const order = pts.map((_, i) => i).sort((i, j) => pts[i].n - pts[j].n);
  return (
    <svg className="neural__still" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {EDGES.map(([a, c], e) => (
        <line key={e} className="neural__edge" x1={f(pts[a].x)} y1={f(pts[a].y)} x2={f(pts[c].x)} y2={f(pts[c].y)} opacity={(0.04 + 0.16 * (pts[a].n + pts[c].n) / 2).toFixed(2)} />
      ))}
      {EDGES.map(([a, c], e) =>
        b.edge[e] < 0.03 ? null : (
          <line key={`s${e}`} className="neural__lit" x1={f(pts[a].x)} y1={f(pts[a].y)} x2={f(pts[c].x)} y2={f(pts[c].y)} opacity={(b.edge[e] * 0.4).toFixed(2)} />
        )
      )}
      {order.map((i) => {
        const p = pts[i];
        const r = ((0.9 + 1.5 * p.n) * (1 + 0.7 * b.act[i])).toFixed(2);
        return (
          <g key={i}>
            <circle className="neural__node" cx={f(p.x)} cy={f(p.y)} r={r} opacity={(0.16 + 0.5 * p.n).toFixed(2)} />
            {b.act[i] > 0.04 && <circle className="neural__fire" cx={f(p.x)} cy={f(p.y)} r={r} opacity={(Math.min(1, b.act[i] * 1.1) * (0.5 + 0.5 * p.n)).toFixed(2)} />}
          </g>
        );
      })}
    </svg>
  );
}
