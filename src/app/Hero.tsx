"use client";
import { useMemo } from "react";
import Bolt from "./Bolt";
import { run } from "@/lib/engine";
import { pct } from "@/lib/format";
import { emptyPlant, isUntouchedDemo } from "@/lib/plant";
import { setPlant, usePlant } from "@/lib/store";

export default function Hero() {
  const plant = usePlant();
  const r = useMemo(() => run(plant), [plant]);
  const all = r.families.reduce((a, f) => a + f.see * f.made, 0);
  const own = all ? r.families.reduce((a, f) => a + f.ownEmissions, 0) / all : 0;
  const start = () => {
    if (isUntouchedDemo(plant)) setPlant(emptyPlant());
    document.getElementById("check")?.scrollIntoView();
  };
  return (
    <section className="hero">
      <div className="pitch">
        <h1>Should you pay a CBAM verifier?</h1>
        <p>You make bolts or forgings in India for EU buyers. Find out whether your real emissions beat the EU&apos;s default numbers before you spend on verification.</p>
        <div className="actions">
          <button className="btn" onClick={start}>Check my plant</button>
          <a className="btn ghost" href="#check">{plant.demo ? "See the demo plant" : "See my answer"}</a>
        </div>
      </div>
      <Bolt share={own} />
      <p className="legend">
        {all > 0 ? <><span className="heat"><b>{pct(own)}</b> from your furnace</span>
        <span className="cold"><b>{pct(1 - own)}</b> came with the steel you bought</span></> : <span>Enter your figures to see where the carbon comes from</span>}
        <span className="which">{plant.demo ? "Made-up demo plant" : plant.name || "Your plant"}</span>
      </p>
    </section>
  );
}
