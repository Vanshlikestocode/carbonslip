"use client";
import { useEffect, useRef } from "react";
import { eur } from "@/lib/format";

/** A euro figure that runs to its new value. */
export default function Rolling({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let live = true;
    let anim: { cancel(): unknown } | undefined;
    void import("animejs").then(({ animate }) => {
      const s = { n: start };
      if (live && ref.current) anim = animate(s, { n: value, duration: 600, ease: "outQuart", onUpdate: () => { if (ref.current) ref.current.textContent = eur(s.n); }, onComplete: () => { if (ref.current) ref.current.textContent = eur(value); } });
    });
    return () => { live = false; anim?.cancel(); };
  }, [value]);
  return <><b ref={ref} key={value} aria-hidden="true">{eur(value)}</b><span className="sr">{eur(value)}</span></>; // screen readers get only the final figure
}
