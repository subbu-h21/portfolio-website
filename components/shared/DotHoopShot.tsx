"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BALL_R, BOARD, BODY, NET, PATHS, POLE, RIM, STILL, TIME_SCALE, VIEW,
  ballAt, bodyAt, clamp, focusAt, guideAt, netAt, planShot, rimAt, smooth, type Body, type Shot, type V,
} from "./hoopMotion";

/**
 * The hero as a screen of dots. One fine lattice covers the whole hero, very dim.
 * Basketball plays in the right-hand column (simulated in metres; see hoopMotion),
 * but nothing is drawn as a shape: each frame the scene is rendered off screen and
 * every lattice dot it covers grows and darkens by how much of its cell is covered.
 * Cells the body or ball just left fade back over about 200 ms, which is what makes
 * the motion read. A broadcast-style camera follows the player on his way in, then
 * settles on the hoop once the ball is away. Dots are strongest in the middle of
 * the scene and soften toward its ends.
 *
 * Ink dots; the ball is the one use of the accent. Runs only while on screen and
 * playing; under reduced motion one still frame is drawn and held. Scripting off:
 * only the dim lattice (CSS) shows.
 */

// lattice pitch in CSS px, first dot at half a pitch from the hero's top left; finer on narrow screens
// (4 is also the pitch of the no-script lattice in hero.css)
const PITCH_WIDE = 4;
const PITCH_NARROW = 3;

const GROUND_R = 0.4;
const GROUND_A = 0.06;
const R_FILL = 0.46; // largest dot radius, as a share of the pitch
const A_PLAYER = 0.42; // the player: soft on the page
const A_SCENE = 0.6; // the hoop, floor line and shadow keep their weight
const A_BALL = 0.6;
const FAR = 0.5; // the far arm and leg, a shade lighter
const TRAIL_TAU = 0.085; // s: how fast a cell the motion left falls back
const TRAIL_KEEP = 0.5; // how dark a just-left cell stays, relative to full
const LEVELS = 24;
const EDGE = 0.4; // dot strength at the far ends of the scene, relative to its middle
const HOOP_FLOOR = 0.7; // the hoop never fades below this
const CAMERA = 4; // camera spring, 1/s

const LABEL = "Illustration of a basketball player shooting hoops and dunking";

export function DotHoopShot() {
  const wrap = useRef<HTMLDivElement>(null);
  const groundRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [motion, setMotion] = useState(false);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    playingRef.current = playing;
    kickRef.current();
  }, [playing]);

  useEffect(() => {
    const hero = wrap.current?.parentElement;
    const groundCanvas = groundRef.current;
    const sceneCanvas = sceneRef.current;
    const slotEl = hero?.querySelector<HTMLElement>("[data-figure-slot]") ?? null;
    if (!hero || !groundCanvas || !sceneCanvas || !slotEl) return;
    const gctx = groundCanvas.getContext("2d");
    const sctx = sceneCanvas.getContext("2d");
    // three coverage layers, all kept on the CPU since they are read back every frame
    const layer = () => {
      const c = document.createElement("canvas");
      return { c, x: c.getContext("2d", { willReadFrequently: true }) };
    };
    const env = layer(); // hoop, floor line, shadow
    const body = layer(); // the player, behind the ball
    const front = layer(); // the shooting arm, in front of the ball
    const far = layer(); // the far limbs, laid into `body` lighter
    if (!gctx || !sctx || !env.x || !body.x || !front.x || !far.x) return;
    const ectx = env.x, bctx = body.x, fctx = front.x, xctx = far.x;
    setSlot(slotEl);

    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue("--color-ink").trim() || "black";
    const accent = css.getPropertyValue("--color-accent").trim() || "orange";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 60rem)");
    setMotion(!still);
    // the token colours as sRGB bytes, for writing pixels directly
    const rgbOf = (colour: string) => {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return [0, 0, 0];
      g.fillStyle = colour;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const inkRGB = rgbOf(ink);
    const accentRGB = rgbOf(accent);

    const paths = {
      torso: new Path2D(PATHS.torso),
      shorts: new Path2D(PATHS.shorts),
      shoe: new Path2D(PATHS.shoe),
      head: new Path2D(PATHS.head),
    };

    let W = 0, H = 0, dpr = 1;
    let pitch = PITCH_WIDE, origin = pitch / 2, rMax = pitch * R_FILL;
    let k = 100; // px per metre
    let sceneL = 0, sceneR = 1, sceneT = 0, groundY = 0, viewW = 4; // hero px; view width in metres
    let camL = 0, camV = 0, camSet = false; // camera: the metre at the scene's left edge
    let i0 = 0, j0 = 0, cols = 0, rows = 0;
    let trailInk = new Float32Array(0);
    let trailBall = new Float32Array(0);
    let img: ImageData | null = null;
    let rx0 = 0, ry0 = 0;
    let shot: Shot = STILL.shot;
    let clock = STILL.t;
    let raf = 0;
    let last = 0;
    let onScreen = false;
    let disposed = false;

    const snap = (v: number) => Math.round(v * dpr) / dpr;
    const toX = (x: number) => sceneL + (x - camL) * k;
    const toY = (y: number) => groundY - y * k;

    /** Dot strength across the scene: full in the middle, easing to EDGE at both ends and beyond. */
    const fadeAt = (x: number) => {
      const w = sceneR - sceneL;
      const c = (sceneL + sceneR) / 2;
      const f = x < c ? smooth(sceneL - 0.35 * w, c - 0.15 * w, x) : 1 - smooth(c + 0.1 * w, sceneR + 0.3 * w, x);
      return EDGE + (1 - EDGE) * f;
    };

    const layout = () => {
      W = hero.clientWidth;
      H = hero.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      pitch = wide.matches ? PITCH_WIDE : PITCH_NARROW;
      origin = pitch / 2;
      rMax = pitch * R_FILL;
      for (const c of [groundCanvas, sceneCanvas]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        c.style.width = `${W}px`;
        c.style.height = `${H}px`;
      }

      // the scene: the figure column (and on wide screens the padding above it and a little either side),
      // bottom-anchored, framing the floor to VIEW.h metres
      const hr = hero.getBoundingClientRect();
      const sr = slotEl.getBoundingClientRect();
      const sLeft = sr.left - hr.left;
      const sTop = sr.top - hr.top;
      const sBottom = sr.bottom - hr.top;
      const top = wide.matches ? Math.max(0, sTop - 64) : sTop;
      sceneL = wide.matches ? Math.max(0, sLeft - 24) : sLeft;
      sceneR = wide.matches ? Math.min(W - 12, sLeft + sr.width + 48) : sLeft + sr.width;
      groundY = sBottom - 6;
      sceneT = top;
      k = Math.max(10, (groundY - top) / VIEW.h);
      viewW = (sceneR - sceneL) / k;
      camSet = false;

      i0 = Math.max(0, Math.floor(sceneL / pitch));
      j0 = Math.max(0, Math.floor(top / pitch));
      const i1 = Math.min(Math.floor((W - 1) / pitch), Math.ceil(sceneR / pitch));
      const j1 = Math.min(Math.floor((H - 1) / pitch), Math.ceil(sBottom / pitch));
      cols = Math.max(0, i1 - i0 + 1);
      rows = Math.max(0, j1 - j0 + 1);
      for (const l of [env, body, front, far]) {
        l.c.width = Math.max(1, cols);
        l.c.height = Math.max(1, rows);
      }
      trailInk = new Float32Array(cols * rows);
      trailBall = new Float32Array(cols * rows);
      sctx!.setTransform(1, 0, 0, 1, 0, 0);
      sctx!.clearRect(0, 0, sceneCanvas!.width, sceneCanvas!.height);
      rx0 = Math.max(0, Math.floor(i0 * pitch * dpr));
      ry0 = Math.max(0, Math.floor(j0 * pitch * dpr));
      const rw = Math.min(sceneCanvas!.width, Math.ceil((i0 + cols) * pitch * dpr) + 2) - rx0;
      const rh = Math.min(sceneCanvas!.height, Math.ceil((j0 + rows) * pitch * dpr) + 2) - ry0;
      img = rw > 0 && rh > 0 ? sctx!.createImageData(rw, rh) : null;

      drawGround();
      drawFrame(clock, 0);
    };

    /** The dim lattice over the whole hero: fading toward the next section, and softer away from the scene's middle. */
    function drawGround() {
      const g = gctx!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, groundCanvas!.width, groundCanvas!.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = ink;
      const colFade: number[] = [];
      for (let x = origin; x < W; x += pitch) colFade.push(fadeAt(x));
      const buckets: number[][] = Array.from({ length: LEVELS }, () => []);
      for (let y = origin; y < H; y += pitch) {
        const down = 1 - Math.min(1, Math.max(0, (y - H * 0.6) / (H * 0.37)));
        const rowA = down * down * (3 - 2 * down);
        if (rowA <= 0.02) continue;
        const sy = snap(y);
        let ci = 0;
        for (let x = origin; x < W; x += pitch, ci++) {
          const a = rowA * colFade[ci];
          buckets[Math.min(LEVELS - 1, Math.round(a * (LEVELS - 1)))].push(snap(x), sy, colFade[ci]);
        }
      }
      for (let l = 1; l < LEVELS; l++) {
        const list = buckets[l];
        if (!list.length) continue;
        g.globalAlpha = (GROUND_A * l) / (LEVELS - 1);
        g.beginPath();
        for (let q = 0; q < list.length; q += 3) {
          const r = GROUND_R * (0.75 + 0.25 * list[q + 2]);
          g.moveTo(list[q] + r, list[q + 1]);
          g.arc(list[q], list[q + 1], r, 0, Math.PI * 2);
        }
        g.fill();
      }
      g.globalAlpha = 1;
    }

    /* ── shapes, drawn in metres (the layer transform maps metres to cells, y up) ── */

    const line = (c: CanvasRenderingContext2D, a: V, b: V, w: number) => {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    };
    /** A limb segment: round at both ends, tapering from radius ra to rb. */
    const taper = (c: CanvasRenderingContext2D, a: V, b: V, ra: number, rb: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1e-6;
      const nx = -dy / L;
      const ny = dx / L;
      c.beginPath();
      c.moveTo(a.x + nx * ra, a.y + ny * ra);
      c.lineTo(b.x + nx * rb, b.y + ny * rb);
      c.lineTo(b.x - nx * rb, b.y - ny * rb);
      c.lineTo(a.x - nx * ra, a.y - ny * ra);
      c.closePath();
      c.moveTo(a.x + ra, a.y);
      c.arc(a.x, a.y, ra, 0, Math.PI * 2);
      c.moveTo(b.x + rb, b.y);
      c.arc(b.x, b.y, rb, 0, Math.PI * 2);
      c.fill();
    };
    const placed = (c: CanvasRenderingContext2D, at: V, angle: number, path: Path2D) => {
      c.save();
      c.translate(at.x, at.y);
      c.rotate(angle);
      c.fill(path);
      c.restore();
    };
    const toward = (a: V, b: V) => Math.atan2(b.y - a.y, b.x - a.x);
    const along = (a: V, angle: number, len: number) => ({ x: a.x + len * Math.cos(angle), y: a.y + len * Math.sin(angle) });

    const legOf = (c: CanvasRenderingContext2D, b: Body, near: boolean) => {
      const knee = near ? b.nearKnee : b.farKnee;
      const calf = near ? b.nearCalf : b.farCalf;
      const ankle = near ? b.nearAnkle : b.farAnkle;
      taper(c, b.hip, knee, 0.085, 0.062);
      placed(c, b.hip, toward(b.hip, knee), paths.shorts);
      taper(c, knee, calf, 0.058, 0.068);
      taper(c, calf, ankle, 0.068, 0.036);
      placed(c, ankle, near ? b.nearFoot : b.farFoot, paths.shoe);
    };
    const armOf = (c: CanvasRenderingContext2D, sh: V, el: V, wr: V, hand: number) => {
      taper(c, sh, el, 0.058, 0.046);
      taper(c, el, wr, 0.044, 0.033);
      taper(c, wr, along(wr, hand, BODY.hand), 0.034, 0.024);
    };

    /** Render the scene into the coverage layers (one pixel per lattice cell). */
    function renderScene(t: number, b: Body) {
      const a = k / pitch;
      const e = (sceneL - camL * k - i0 * pitch) / pitch;
      const f = (groundY - j0 * pitch) / pitch;
      for (const c of [ectx, bctx, fctx, xctx]) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, env.c.width, env.c.height);
        c.setTransform(a, 0, 0, -a, e, f);
        c.fillStyle = ink;
        c.strokeStyle = ink;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.globalAlpha = 1;
      }

      // the floor line and the player's shadow, which thins as he leaves the floor
      const lift = clamp((b.root.y - 1.04) / 1.0);
      ectx.globalAlpha = 0.35;
      line(ectx, { x: camL - 1, y: 0 }, { x: camL + viewW + 1, y: 0 }, 0.012);
      ectx.globalAlpha = 0.14 * (1 - 0.6 * lift) * b.opacity;
      for (const s of [1, 0.62]) {
        ectx.beginPath();
        ectx.ellipse(b.root.x + 0.03, -0.01, 0.36 * s * (1 - 0.25 * lift), 0.045 * s, 0, 0, Math.PI * 2);
        ectx.fill();
      }

      // the hoop: pole, arm, backboard, rim and net; the rim and net shake after a slam or a hard contact
      const dy = rimAt(shot, t);
      ectx.globalAlpha = 0.6;
      ectx.fillRect(POLE.x, 0, POLE.w, POLE.top);
      ectx.fillRect(BOARD.x, BOARD.y0, BOARD.w, BOARD.y1 - BOARD.y0);
      line(ectx, { x: BOARD.x + BOARD.w, y: 3.3 }, { x: POLE.x, y: 3.3 }, 0.035);
      line(ectx, { x: BOARD.x + BOARD.w, y: 3.1 }, { x: POLE.x, y: 2.85 }, 0.03);
      line(ectx, { x: RIM.x + RIM.r, y: RIM.y + dy }, { x: BOARD.x, y: RIM.y }, 0.03);
      const net = netAt(shot, t);
      ectx.save();
      ectx.translate(RIM.x, RIM.y + dy);
      ectx.transform(1, 0, -Math.tan(net.skew), net.stretch, 0, 0);
      ectx.globalAlpha = 0.5;
      const top = [-1, -0.5, 0, 0.5, 1].map((u) => u * RIM.r);
      const bot = [-1, -0.5, 0, 0.5, 1].map((u) => u * NET.bottom);
      for (let i = 0; i < 5; i++) {
        line(ectx, { x: top[i], y: 0 }, { x: bot[i], y: -NET.depth }, 0.013);
        if (i < 4) line(ectx, { x: top[i], y: 0 }, { x: bot[i + 1], y: -NET.depth }, 0.013);
        if (i > 0) line(ectx, { x: top[i], y: 0 }, { x: bot[i - 1], y: -NET.depth }, 0.013);
      }
      ectx.lineWidth = 0.013;
      ectx.beginPath();
      ectx.ellipse(0, -NET.depth, NET.bottom, 0.02, 0, 0, Math.PI * 2);
      ectx.stroke();
      ectx.restore();
      ectx.globalAlpha = 1;
      ectx.lineWidth = 0.026;
      ectx.beginPath();
      ectx.ellipse(RIM.x, RIM.y + dy, RIM.r, 0.035, 0, 0, Math.PI * 2);
      ectx.stroke();

      if (b.opacity <= 0.01) return;
      // far arm and leg on their own layer, laid in lighter (no darker overlaps at the joints)
      legOf(xctx, b, false);
      armOf(xctx, b.farShoulder, b.farElbow, b.farWrist, b.farHand);
      bctx.save();
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.globalAlpha = FAR * b.opacity;
      bctx.drawImage(far.c, 0, 0);
      bctx.restore();
      // near leg, torso, neck, head
      bctx.globalAlpha = b.opacity;
      legOf(bctx, b, true);
      placed(bctx, b.hip, b.lean, paths.torso);
      taper(bctx, b.neck, b.head, 0.046, 0.04);
      placed(bctx, b.head, b.headAngle, paths.head);
      // the shooting arm, in front of the ball
      fctx.globalAlpha = b.opacity;
      armOf(fctx, b.shoulder, b.nearElbow, b.nearWrist, b.nearHand);
    }

    function drawFrame(t: number, dt: number) {
      if (!cols || !rows || !img) return;
      const b = bodyAt(shot, t);
      const ball = ballAt(shot, t, b);

      // camera: follow the player in (leading him a little), then hold on the hoop once the ball is away;
      // he is never allowed out of frame
      const focus = focusAt(shot, t, b);
      const hoopLeft = RIM.x + VIEW.right - viewW;
      const want = focus.hoop ? hoopLeft : Math.min(hoopLeft, focus.left + b.rootV.x * 0.3);
      if (!camSet) {
        camL = want;
        camV = 0;
        camSet = true;
      } else if (dt > 0) {
        camV += (CAMERA * CAMERA * (want - camL) - 2 * CAMERA * camV) * dt;
        camL += camV * dt;
      }
      // in frame: the player on his way in; once the ball is away, the ball (the camera is heading for the hoop)
      const xs = focus.hoop
        ? ball.free && ball.opacity > 0.05 ? [ball.p.x] : []
        : b.opacity > 0.05 ? [b.nearWrist.x, b.farWrist.x, b.nearAnkle.x, b.farAnkle.x, b.head.x, ball.p.x] : [];
      if (xs.length) {
        const lo = Math.min(...xs) - 0.25;
        const hi = Math.max(...xs) + 0.25;
        if (hi - lo < viewW) {
          if (camL > lo) { camL = lo; camV = Math.min(camV, 0); }
          if (camL + viewW < hi) { camL = hi - viewW; camV = Math.max(camV, 0); }
        }
      }

      renderScene(t, b);
      const eData = ectx.getImageData(0, 0, cols, rows).data;
      const bData = bctx.getImageData(0, 0, cols, rows).data;
      const fData = fctx.getImageData(0, 0, cols, rows).data;
      const decay = dt > 0 ? Math.exp(-dt / TRAIL_TAU) : 0;
      const bx = toX(ball.p.x);
      const by = toY(ball.p.y);
      const br = BALL_R * k;
      const hoopX = toX(RIM.x - RIM.r - 0.12);
      const colFade = new Float32Array(cols);
      for (let c = 0; c < cols; c++) {
        const cx = origin + (i0 + c) * pitch;
        colFade[c] = cx >= hoopX ? Math.max(HOOP_FLOOR, fadeAt(cx)) : fadeAt(cx);
      }

      const out = img.data;
      const iw = img.width;
      const ih = img.height;
      out.fill(0);
      const disc = (cx: number, cy: number, radius: number, alpha: number, rgb: number[]) => {
        const px = cx * dpr - rx0;
        const py = cy * dpr - ry0;
        const R = radius * dpr;
        const xa = Math.max(0, Math.floor(px - R - 1));
        const xb = Math.min(iw - 1, Math.ceil(px + R + 1));
        const ya = Math.max(0, Math.floor(py - R - 1));
        const yb = Math.min(ih - 1, Math.ceil(py + R + 1));
        const inner = R > 0.5 ? (R - 0.5) * (R - 0.5) : -1;
        const outer = (R + 0.5) * (R + 0.5);
        const full = Math.round(255 * alpha);
        for (let y = ya; y <= yb; y++) {
          const dy = y + 0.5 - py;
          for (let x = xa; x <= xb; x++) {
            const dx = x + 0.5 - px;
            const d2 = dx * dx + dy * dy;
            if (d2 >= outer) continue;
            // only the rim of the disc needs the square root
            const a = d2 <= inner ? full : Math.round(255 * alpha * (R + 0.5 - Math.sqrt(d2)));
            const o = (y * iw + x) * 4;
            if (a <= out[o + 3]) continue;
            out[o] = rgb[0];
            out[o + 1] = rgb[1];
            out[o + 2] = rgb[2];
            out[o + 3] = a;
          }
        }
      };
      const tone = (v: number, top: number) => GROUND_A + (top - GROUND_A) * Math.min(1, v * 1.4);

      for (let r = 0; r < rows; r++) {
        const cy = origin + (j0 + r) * pitch;
        for (let c = 0; c < cols; c++) {
          const p = (r * cols + c) * 4 + 3;
          const cEnv = eData[p] / 255;
          const cBody = bData[p] / 255;
          const cFront = fData[p] / 255;
          const cx = origin + (i0 + c) * pitch;
          const ddx = cx - bx;
          const ddy = cy - by;
          const reachB = br + pitch;
          let cBall = 0;
          if (ddx < reachB && ddx > -reachB && ddy < reachB && ddy > -reachB) {
            cBall = clamp((br - Math.sqrt(ddx * ddx + ddy * ddy)) / pitch + 0.5) * ball.opacity;
          }

          const i = r * cols + c;
          const player = cBody > cFront ? cBody : cFront;
          let ti = trailInk[i] * decay;
          if (player > ti) ti = player;
          trailInk[i] = ti < 0.005 ? 0 : ti;
          let tb = trailBall[i] * decay;
          if (cBall > tb) tb = cBall;
          trailBall[i] = tb < 0.005 ? 0 : tb;
          if (player === 0 && cEnv === 0 && cBall === 0 && ti < 0.06 && tb < 0.06) continue;

          const playerV = Math.max(player, TRAIL_KEEP * ti);
          const ballV = Math.max(cBall, TRAIL_KEEP * tb);
          const inkA = Math.max(playerV >= 0.03 ? tone(playerV, A_PLAYER) : 0, cEnv >= 0.03 ? tone(cEnv, A_SCENE) : 0);
          const inkV = Math.max(playerV, cEnv);
          const isBall = (cBall > 0.25 && cBall >= cFront) || (ballV >= 0.03 && tone(ballV, A_BALL) > inkA + 0.03);
          const v = isBall ? ballV : inkV;
          if (v < 0.03) continue;
          const fade = isBall ? Math.max(0.8, colFade[c]) : colFade[c];
          const alpha = (isBall ? tone(ballV, A_BALL) : inkA) * fade;
          const radius = (GROUND_R + (rMax - GROUND_R) * Math.sqrt(v)) * (0.7 + 0.3 * fade);
          disc(snap(cx), snap(cy), radius, alpha, isBall ? accentRGB : inkRGB);
        }
      }

      sctx!.setTransform(1, 0, 0, 1, 0, 0);
      sctx!.putImageData(img, rx0, ry0);
      sctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // the thin orange line marking the top of a jump shot's arc
      const g = guideAt(shot, t);
      if (g) {
        sctx!.globalAlpha = g.alpha * 0.9;
        sctx!.fillStyle = accent;
        const gy = snap(toY(g.at.y + BALL_R + 0.14));
        const gx0 = snap(toX(g.at.x - 0.24));
        const gx1 = snap(toX(g.at.x + 0.24));
        const hair = 1 / dpr;
        if (gx1 > sceneL && gx0 < sceneR && gy > sceneT + 6) {
          sctx!.fillRect(gx0, gy, gx1 - gx0, hair);
          sctx!.fillRect(gx0, gy - 4, hair, 9);
          sctx!.fillRect(gx1 - hair, gy - 4, hair, 9);
        }
      }
      sctx!.globalAlpha = 1;
    }

    const frame = (now: number) => {
      raf = 0;
      if (disposed || !running()) return;
      const real = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += real * TIME_SCALE;
      if (clock >= shot.dur) {
        clock -= shot.dur;
        shot = planShot(Math.random, shot.kind, shot.endX);
      }
      drawFrame(clock, real);
      raf = requestAnimationFrame(frame);
    };
    const running = () => !still && playingRef.current && onScreen && !document.hidden;
    const kick = () => {
      if (disposed || raf || !running()) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    const ro = new ResizeObserver(() => layout());
    ro.observe(hero);
    ro.observe(slotEl);
    const io = new IntersectionObserver(([en]) => {
      onScreen = en.isIntersecting;
      kick();
    });
    io.observe(slotEl);
    document.addEventListener("visibilitychange", kick);
    wide.addEventListener("change", layout);
    layout();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", kick);
      wide.removeEventListener("change", layout);
      kickRef.current = () => {};
    };
  }, []);

  return (
    <>
      <div ref={wrap} className="hero__dots" aria-hidden="true">
        <canvas ref={groundRef} aria-hidden="true" />
        <canvas ref={sceneRef} aria-hidden="true" />
      </div>
      {slot &&
        createPortal(
          <>
            <div className="hero__scene" role="img" aria-label={LABEL} />
            {motion && (
              <button
                type="button"
                className="btn btn--sm hero__pause"
                onClick={() => setPlaying((p) => !p)}
                aria-pressed={!playing}
              >
                {playing ? "Pause motion" : "Play motion"}
              </button>
            )}
          </>,
          slot
        )}
    </>
  );
}
