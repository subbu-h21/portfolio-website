"use client";

import { useEffect, useRef, useState } from "react";

type Guide = { key: string; label?: string; units?: number; y: number; len?: number };

/**
 * The name set as a wordmark under construction, first name over surname. The
 * guides are measured from the face the browser actually rendered (ascender,
 * cap height, x-height, baseline, descender, in units of 1000), never placed by
 * eye. The first line carries all five with their readouts; the second line
 * carries its cap height, x-height and baseline. With scripting off, or on
 * narrow screens, only the name shows.
 */
export function Wordmark({ text }: { text: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const probe1 = useRef<HTMLSpanElement>(null);
  const probe2 = useRef<HTMLSpanElement>(null);
  const [guides, setGuides] = useState<Guide[]>([]);

  const [first, ...rest] = text.split(" ");
  const second = rest.join(" ");

  useEffect(() => {
    let cancelled = false;

    const measure = async () => {
      const h = head.current;
      const p1 = probe1.current;
      const p2 = probe2.current;
      const w = wrap.current;
      if (!h || !p1 || !w) return;

      if (window.matchMedia("(max-width: 59.99rem)").matches) {
        setGuides([]);
        return;
      }

      const cs = getComputedStyle(h);
      await document.fonts.load(`${cs.fontWeight} 100px ${cs.fontFamily}`, text);
      if (cancelled) return;

      const fontSize = parseFloat(cs.fontSize);
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return;
      ctx.font = `${cs.fontWeight} 1000px ${cs.fontFamily}`;

      // Only letters the wordmark really contains.
      const asc = ctx.measureText("bd").actualBoundingBoxAscent;
      const cap = ctx.measureText("SH").actualBoundingBoxAscent;
      const xh = ctx.measureText("x").actualBoundingBoxAscent;
      const desc = ctx.measureText("gy").actualBoundingBoxDescent;

      const top = w.getBoundingClientRect().top;
      const b1 = p1.getBoundingClientRect().bottom - top;
      const at1 = (units: number) => b1 - (units / 1000) * fontSize;

      const next: Guide[] = [
        { key: "asc", label: "Ascender", units: Math.round(asc), y: at1(asc) },
        { key: "cap", label: "Cap height", units: Math.round(cap), y: at1(cap) },
        { key: "xh", label: "x-height", units: Math.round(xh), y: at1(xh) },
        { key: "base", label: "Baseline", units: 0, y: b1 },
        { key: "desc", label: "Descender", units: -Math.round(desc), y: at1(-desc) },
      ];

      if (p2) {
        const b2 = p2.getBoundingClientRect().bottom - top;
        const at2 = (units: number) => b2 - (units / 1000) * fontSize;
        // The surname's guides step down in length: each lower one stops a little sooner.
        next.push(
          { key: "cap2", y: at2(cap), len: 0.82 },
          { key: "xh2", y: at2(xh), len: 0.66 },
          { key: "base2", y: b2, len: 0.5 }
        );
      }
      setGuides(next);
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    if (wrap.current) ro.observe(wrap.current);
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [text]);

  // Readouts keep their order and never touch: nudge any that would.
  const reads = new Map<string, number>();
  let prev = -Infinity;
  guides
    .filter((g) => g.label)
    .forEach((g) => {
      const y = Math.max(g.y, prev + 14);
      reads.set(g.key, y);
      prev = y;
    });

  return (
    <div ref={wrap} className="wordmark crop crop--lg">
      <h1 ref={head} className="wordmark__h">
        <span className="wordmark__line">
          {first}
          <span ref={probe1} className="wordmark__probe" aria-hidden="true" />
        </span>{" "}
        {second && (
          <span className="wordmark__line">
            {second}
            <span ref={probe2} className="wordmark__probe" aria-hidden="true" />
          </span>
        )}
      </h1>

      {guides.length > 0 && (
        <div className="wordmark__guides" aria-hidden="true">
          {guides.map((g, i) => (
            <div key={g.key}>
              <div
                className="guide"
                style={{
                  top: g.y,
                  ["--i" as string]: i,
                  ...(g.len ? { right: "auto", width: `${g.len * 100}%` } : {}),
                }}
              />
              {g.label && (
                <>
                  <div className="guide__tick" style={{ top: g.y, ["--i" as string]: i }} />
                  <span
                    className="guide__read"
                    style={{ top: (reads.get(g.key) ?? g.y) - 5, ["--i" as string]: i }}
                  >
                    {g.label} {g.units}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
