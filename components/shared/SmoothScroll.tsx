"use client";

import { useEffect } from "react";
import Lenis from "lenis";

// One shared instance, so anything on the page (the nav, the hero button) can ask for a smooth scroll.
let instance: Lenis | null = null;

const ease = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

/** Scroll to a section ("#projects"), an element or a position, easing the whole way. */
export function smoothScrollTo(target: string | HTMLElement | number) {
  if (instance) {
    instance.scrollTo(target, { duration: 1.6, easing: ease });
    return;
  }
  // Reduced motion, or before the script has started: the browser's own jump.
  if (typeof target === "number") window.scrollTo({ top: target });
  else {
    const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    el?.scrollIntoView();
  }
}

export function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Nobody who asked for less motion gets a scroll animation.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.2,
      easing: ease,
      smoothWheel: true,
      // every <a href="#section"> on the page (View Projects, in-page links) scrolls smoothly too
      anchors: { duration: 1.6, easing: ease },
    });
    instance = lenis;

    let rafId: number;

    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }

    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      instance = null;
    };
  }, []);

  return <>{children}</>;
}
