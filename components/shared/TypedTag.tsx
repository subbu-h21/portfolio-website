"use client";

import { useEffect, useState } from "react";

const WORD = "Difference Maker";

type Phase = "pending" | "typing" | "done";

/**
 * The hero tagline. It opens as an empty pair of brackets with a blinking caret, types the words
 * between them, then settles into the three blinking dots. The words are always in the markup
 * (read out in full, shown in full without scripting or under reduced motion).
 */
export function TypedTag() {
  const [count, setCount] = useState(WORD.length);
  const [phase, setPhase] = useState<Phase>("pending");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      i += 1;
      setCount(i);
      timer = setTimeout(i < WORD.length ? step : () => setPhase("done"), i < WORD.length ? 60 + Math.random() * 70 : 450);
    };
    setCount(0);
    setPhase("typing");
    timer = setTimeout(step, 750);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p className="hero__tag" data-typing={phase}>
      <code className="hero__code">
        <span className="tag__br" aria-hidden="true">
          &lt;
        </span>
        <span className="visually-hidden">{WORD}</span>
        <span className="tag__word" aria-hidden="true">
          {WORD.slice(0, count)}
        </span>
        <span className="tag__caret" aria-hidden="true" />
        <span className="tag__br" aria-hidden="true">
          &gt;
        </span>
      </code>
      <span className="typing" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </p>
  );
}
