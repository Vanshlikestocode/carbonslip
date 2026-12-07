"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Check from "./Check";
import Rolling from "./Rolling";
import type { Scene, Weigh } from "./scene";
import { run } from "@/lib/engine";
import { eur, pct } from "@/lib/format";
import { isUntouchedDemo } from "@/lib/plant";
import { setPlant, usePlant } from "@/lib/store";
import { FIELD, PARTS, partOf, startFrom, TRIAL_EU, tryOut, type Part, type Trial } from "@/lib/trial";

export default function Story() {
  const plant = usePlant();
  const [x, setX] = useState<Trial>({ part: "bolt", alloy: false, scrap: 8 });
  const r = useMemo(() => tryOut(x), [x]);
  const stage = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLElement>(null);
  const scene = useRef<Scene | null>(null);
  // Down at the form, the same steel shows the visitor's own plant.
  const [tab, setTab] = useState(0);
  const [fresh, setFresh] = useState(0); // a blank form, from its first question
  const [bench, setBench] = useState(false);
  const [weigh, setWeigh] = useState<Weigh | null>(null);
  const real = useMemo(() => run(plant), [plant]);
  const fam = real.families[Math.min(tab, real.families.length - 1)];
  const euTonnes = fam.goods.reduce((a, g) => a + g.good.eu, 0);
  const gap = euTonnes ? fam.goods.reduce((a, g) => a + g.euSaving, 0) / euTonnes : 0;
  const part = bench ? partOf(fam.goods[0]?.good.cn ?? "") : x.part;
  const show = useMemo(() => ({ ...r, part, gap: bench ? gap : r.gap, field: FIELD[real.verdict], weigh: bench ? weigh : null }), [r, part, bench, gap, real.verdict, weigh]);
  const latest = useRef(show);
  useEffect(() => {
    latest.current = show;
    scene.current?.show(show);
  }, [show]);
  useEffect(() => { if (bench) scene.current?.hit(); }, [bench, plant]);

  useEffect(() => {
    const root = document.documentElement, el = story.current!;
    let gone = false;
    const onScroll = () => {
      // The scene's clock: 0 at the first panel, 1 at the second, and so on.
      const tops = [...el.querySelectorAll<HTMLElement>(".sc")].map((s) => s.offsetTop);
      const y = scrollY - el.offsetTop;
      const i = Math.max(0, tops.findLastIndex((v) => v <= y));
      const q = i === tops.length - 1 ? i : i + Math.max(0, y - tops[i]) / (tops[i + 1] - tops[i]);
      scene.current?.scroll(q);
      setBench(q > 4.4);
      root.dataset.scene = y < el.offsetHeight - 60 ? String(Math.round(q)) : "app";
      root.dataset.past = String(y > el.offsetHeight - innerHeight + 24); // the next section has come into view
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    import("./scene").then(({ createScene }) => {
      if (gone || !stage.current) return;
      scene.current = createScene(stage.current, matchMedia("(prefers-reduced-motion: reduce)").matches);
      scene.current.show(latest.current);
      onScroll();
    }).catch(() => {}); // no WebGL: the colour and the words still tell the story
    return () => {
      gone = true;
      removeEventListener("scroll", onScroll);
      delete root.dataset.scene;
      delete root.dataset.past;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const start = () => {
    if (isUntouchedDemo(plant)) { setPlant(startFrom(x)); setTab(0); setFresh(fresh + 1); }
    document.getElementById("check")?.scrollIntoView();
    setTimeout(() => document.querySelector<HTMLElement>("#check .panel h3")?.focus({ preventScroll: true }));
  };
  const set = (y: Partial<Trial>) => {
    setX({ ...x, ...y });
    if (y.scrap === undefined) scene.current?.hit();
  };
  const wins = r.gap > 0.5;

  return (
    <section className="story" ref={story} aria-label="Carbonslip">
      <div className="stage" ref={stage} aria-hidden="true" />
      <div className="scenes">
        <div className="sc s0">
          <div className="say">
            <h1>Europe is guessing your carbon.</h1>
            <p>For Indian steel exporters. Your EU buyer pays a carbon fee on that guess. Is proving your real number worth a verifier&apos;s bill?</p>
            <button className="btn" onClick={start}>Check my plant</button>
            <p className="hint">Touch the steel to heat it. Drag to spin it.</p>
          </div>
          <form className="try" onSubmit={(e) => e.preventDefault()} aria-label="Try an example">
            <div><p className="gap" aria-live="polite"><Rolling value={Math.abs(r.gap)} /><span>{wins ? "saved" : "lost"} per tonne by proving it. <em>Made-up example</em></span></p>
            <div className="temper" aria-hidden="true"><i style={{ left: `${Math.max(2, Math.min(98, 50 + r.gap / 2.4))}%` }} /></div>
            <p className="ends" aria-hidden="true"><span>keep the guess</span><span>prove yours</span></p></div>
            <fieldset className="chips"><legend>Part</legend>{(Object.keys(PARTS) as Part[]).map((k) => <label key={k}><input type="radio" name="part" checked={x.part === k} onChange={() => set({ part: k })} /><span>{PARTS[k].name}</span></label>)}</fieldset>
            <fieldset className="chips"><legend>Steel</legend>{[false, true].map((a) => <label key={String(a)}><input type="radio" name="steel" checked={x.alloy === a} onChange={() => set({ alloy: a })} /><span>{a ? "Alloy or boron" : "Plain carbon"}</span></label>)}</fieldset>
            <label className="scrap"><span>Steel lost as scrap <b>{x.scrap}%</b></span><input type="range" min={2} max={35} value={x.scrap} onChange={(e) => set({ scrap: Number(e.target.value) })} /></label>
          </form>
        </div>
        <div className="sc s1"><div className="say">
          <h2>Only <em>{pct(r.own)}</em> of it is your fire.</h2>
          <p className="tag">Made-up example</p>
          <p>The glowing part is your furnace. The rest was made at the steel mill before you bought it.</p>
        </div></div>
        <div className="sc s2"><div className="say">
          <h2>Two numbers. Two bills.</h2>
          <p>Your buyer pays on Europe&apos;s guess, or on yours once it&apos;s proven. Each piece is €12 a tonne.</p>
          <p className="tag">Made-up example</p>
          <dl className="two"><div><dt>Europe&apos;s guess</dt><dd><Rolling value={r.guess} /></dd></div><div><dt>Your real number</dt><dd><Rolling value={r.real} /></dd></div></dl>
          <label className="scrap"><span>Waste more steel <b>{x.scrap}%</b></span><input type="range" min={2} max={35} value={x.scrap} onChange={(e) => set({ scrap: Number(e.target.value) })} /></label>
          <p className="hint">Sweep across the piles. Press to strike them.</p>
        </div></div>
        <div className="sc s3"><div className="say">
          <h2>{wins ? "This is the money." : "This one burns money."}</h2>
          <p>{wins ? <>On {TRIAL_EU} tonnes a year, the gap is <b>{eur(r.year)}</b>. A verifier costs about <b>{eur(r.cost)}</b>.</> : <>The real number costs <b>{eur(-r.gap)}</b> a tonne more than the guess. Don&apos;t pay to prove it.</>}</p>
          <p className="tag">Made-up example</p>
          <p className="hint">Strike the loose ones.</p>
        </div></div>
        <div className="sc s4"><div className="say">
          <h2>{r.verdict === "pays" ? "Prove it." : r.verdict === "close" ? "Too close to call." : wins ? "Not worth it." : "Let them guess."}</h2>
          <p>That&apos;s a made-up example. Your answer needs your steel, fuel and tonnes.</p>
          <button className="btn" onClick={start}>Check my plant</button>
        </div></div>
        <div className="sc s5"><Check key={fresh} tab={tab} setTab={setTab} onWeigh={setWeigh} /></div>
      </div>
    </section>
  );
}
