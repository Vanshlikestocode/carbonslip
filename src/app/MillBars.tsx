"use client";
import { useState } from "react";
import { millSaving, ROUTES, type Plant, type Result } from "@/lib/engine";
import { eur } from "@/lib/format";

/** Drag the mill's number and see what its report would be worth. */
export default function MillBars({ plant, result }: { plant: Plant; result: Result }) {
  const [see, setSee] = useState(2);
  const rows = Object.entries(ROUTES).map(([id, name]) => ({ id, name, value: millSaving(plant, see, id) }));
  const top = Math.max(result.defaultCost, 1); // no saving can beat the whole bill
  const width = (n: number) => `${Math.max(0, Math.min(100, (n / top) * 100))}%`;
  return (
    <section className="mill-what" aria-labelledby="mill-h">
      <h4 id="mill-h">What if your mill had a verified report?</h4>
      <label className="scrap"><span>The mill&apos;s carbon, per tonne of steel <b>{see.toFixed(1)} t</b></span><input type="range" min={0.5} max={6} step={0.1} value={see} onChange={(e) => setSee(Number(e.target.value))} /></label>
      <dl className="bars">
        <div><dt>Today</dt><dd><i className="now" style={{ width: width(result.saving) }} /><b>{eur(result.saving)}</b></dd></div>
        {rows.map((r) => <div key={r.id}><dt>{r.name}</dt><dd><i style={{ width: width(r.value) }} /><b>{eur(r.value)}</b></dd></div>)}
      </dl>
      <p className="quiet">Saving a year, if all your steel came with that mill&apos;s report. Its free allocation is estimated from the EU benchmark for how it makes steel.</p>
    </section>
  );
}
