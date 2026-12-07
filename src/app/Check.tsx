"use client";
import { useMemo, useRef, useState, type ReactNode } from "react";
import MillBars from "./MillBars";
import Rolling from "./Rolling";
import type { Weigh } from "./scene";
import Slip, { HEAD } from "./Slip";
import { Num, Paste } from "./fields";
import { download } from "@/lib/download";
import { run, type Family, type FuelRow, type Plant, type SteelLot } from "@/lib/engine";
import { DEMO, emptyPlant, EVIDENCE, isUntouchedDemo, newFamily, parsePlant, pasteFuels, pasteGoods, pasteSteel } from "@/lib/plant";
import { describe, fuelById, FUELS, GOODS, ORIGINS, spaced, STEELS, USES, YEARS, type Unit, type Use, type Year } from "@/lib/rules";
import { setPlant, usePlant, useSaved } from "@/lib/store";

const short = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 2) + "…" : s);
const options = (codes: string[]) => codes.map((c) => <option key={c} value={c}>{spaced(c)}: {short(describe(c))}</option>);
const GOOD_OPTIONS = options(GOODS);
const STEEL_OPTIONS = options(STEELS);
const put = <T,>(xs: T[], i: number, x: Partial<T>) => xs.map((y, j) => (j === i ? { ...y, ...x } : y));
const drop = <T,>(xs: T[], i: number) => xs.filter((_, j) => j !== i);
const num = (n: number) => n.toLocaleString("en-IN");
const STEPS = ["Make", "Steel", "Fuel", "Cost", "Answer"];
const ASK = ["What did you make?", "What steel went into it?", "What did you burn?", "What would proof cost?", "Will proof pay for itself?"];

/** One entry, folded to a line. An entry with nothing in it yet starts open. */
function Entry({ label, big, small, blank, remove, children }: { label: string; big: string; small: string; blank: boolean; remove: () => void; children: ReactNode }) {
  const [open] = useState(blank); // only the first look: it must not fold shut while being typed into
  return (
    <div role="group" aria-label={label}>
      <details className="entry" open={open}>
        <summary><b>{big}</b><span>{small}</span></summary>
        <div className="edit">{children}<button className="link x" onClick={remove} aria-label={`Remove ${label}`}>Remove</button></div>
      </details>
    </div>
  );
}

export default function Check({ tab, setTab, onWeigh }: { tab: number; setTab: (n: number) => void; onWeigh: (w: Weigh | null) => void }) {
  const p = usePlant();
  const saved = useSaved();
  const r = useMemo(() => run(p), [p]);
  const [msg, setMsg] = useState("");
  const [step, setStep] = useState(0);
  const [load, setLoad] = useState(0); // a new set of figures: entries start afresh
  const heading = useRef<HTMLHeadingElement>(null);
  const set = (x: Partial<Plant>) => setPlant({ ...p, ...x });
  const fi = Math.min(tab, p.families.length - 1), f = p.families[fi];
  const family = (x: Partial<Family>) => set({ families: put(p.families, fi, x) });
  const fuel = (i: number, x: Partial<FuelRow>) => set({ fuels: put(p.fuels, i, x) });
  const replaceOk = () => isUntouchedDemo(p) || confirm("This replaces the figures you've entered. Carry on?");
  const toHeading = () => setTimeout(() => heading.current?.focus({ preventScroll: true }));
  const go = (n: number) => {
    setStep(n);
    document.getElementById("check")?.scrollIntoView();
    toHeading();
  };
  const replace = (next: Plant) => { setPlant(next); setTab(0); setLoad(load + 1); go(0); };

  async function open(file: File | undefined) {
    if (!file) return;
    let next: Plant | null = null;
    try {
      if (file.size < 1_000_000) next = parsePlant(JSON.parse(await file.text()));
    } catch { /* handled below */ }
    if (!next) return setMsg("That isn't a Carbonslip file.");
    if (!replaceOk()) return;
    replace(next);
    setMsg(`Opened ${file.name}.`);
  }
  const unused = () => GOODS.find((c) => !p.families.some((x) => x.goods.some((g) => g.cn === c))) ?? GOODS[0];
  function addFamily() {
    const n = Math.max(0, ...p.families.map((x) => Number(x.id.slice(1)) || 0)) + 1;
    const next = newFamily(n);
    if (p.families.some((x) => x.goods.some((g) => g.cn === next.goods[0].cn))) next.goods[0].cn = unused();
    set({ families: [...p.families, next] });
    setTab(p.families.length);
    toHeading();
  }
  const key = (kind: string, j: number) => `${load}-${p.demo}-${f.id}-${kind}-${j}`;
  const fix = r.notes.find((n) => n.level === "stop");

  return (
    <section className={step === 4 ? "check answer" : "check"} id="check" aria-labelledby="check-h">
      <div className="panel" onClick={(e) => {
        // A removed entry takes the focus with it, so move it to the next "Add" button.
        const x = e.target as HTMLElement;
        if (!x.matches(".x")) return;
        [...e.currentTarget.querySelectorAll<HTMLElement>(".add > .link")].find((a) => x.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)?.focus();
      }}>
        <div className="bar">
          <h2 id="check-h">{p.demo ? "Demo plant, made-up figures" : p.name || "Your plant"}</h2>
          {isUntouchedDemo(p) ? <button className="link" onClick={() => replace(emptyPlant())}>Use my own figures</button>
            : p.demo && <button className="link" onClick={() => set({ demo: false })}>These are my own figures</button>}
        </div>
        <ol className="steps">{STEPS.map((s, i) => <li key={s}><button aria-current={i === step ? "step" : undefined} className={i <= step ? "done" : ""} onClick={() => go(i)}>{s}</button></li>)}</ol>
        <h3 ref={heading} tabIndex={-1}>{ASK[step]}</h3>

        {step < 2 && p.families.length > 1 && <fieldset className="chips"><legend className="sr">Product family</legend>{p.families.map((x, i) => <label key={x.id}><input type="radio" name="family" checked={i === fi} onChange={() => setTab(i)} /><span>{x.name || `Family ${i + 1}`}</span></label>)}</fieldset>}

        {step === 0 && <div className="page" key={`make-${f.id}`}>
          <p className="help">All of it this year, not only what went to Europe.</p>
          {f.goods.map((g, j) => (
            <Entry key={key("good", j)} label={`product ${j + 1}, ${spaced(g.cn)}`} big={`${num(g.made)} t`} small={`${short(describe(g.cn), 48)} · ${num(g.eu)} t to the EU`} blank={!g.made} remove={() => { family({ goods: drop(f.goods, j) }); setLoad(load + 1); }}>
              <label>CN code<select value={g.cn} title={describe(g.cn)} onChange={(e) => family({ goods: put(f.goods, j, { cn: e.target.value }) })}>{GOOD_OPTIONS}</select></label>
              <div className="row two-up">
                <Num label="Tonnes made" value={g.made} set={(made) => family({ goods: put(f.goods, j, { made }) })} />
                <Num label="Tonnes to EU" value={g.eu} set={(eu) => family({ goods: put(f.goods, j, { eu }) })} />
              </div>
            </Entry>
          ))}
          <div className="add">
            <button className="link" onClick={() => family({ goods: [...f.goods, { cn: unused(), made: 0, eu: 0 }] })}>Add a product</button>
            <Paste what="products" columns="CN code, tonnes made, tonnes to EU" read={pasteGoods} use={(goods) => family({ goods })} />
          </div>
          <details className="more">
            <summary>Made from different steels?</summary>
            <p className="help">Products made from the same steel share a family. Start a new family for each other steel.</p>
            <label>This family&apos;s name<input value={f.name} maxLength={60} onChange={(e) => family({ name: e.target.value })} /></label>
            <div className="add">
              {p.families.length < 20 && <button className="link" onClick={addFamily}>Add a family</button>}
              {p.families.length > 1 && <button className="link x" onClick={() => { set({ families: drop(p.families, fi), fuels: p.fuels.map((x) => (x.family === f.id ? { ...x, family: "all" } : x)) }); setTab(0); toHeading(); }}>Remove this family</button>}
            </div>
          </details>
        </div>}

        {step === 1 && <div className="page" key={`steel-${f.id}`}>
          <p className="help">Steel <em>used</em>, not bought: opening stock, plus bought, minus closing stock.</p>
          {f.steel.map((l, j) => {
            const lot = (x: Partial<SteelLot>) => family({ steel: put(f.steel, j, x) });
            return (
              <Entry key={key("steel", j)} label={`steel ${j + 1}, ${spaced(l.cn)}`} big={`${num(l.tonnes)} t`} small={`${short(describe(l.cn), 48)} · ${l.origin}`} blank={!l.tonnes} remove={() => { family({ steel: drop(f.steel, j) }); setLoad(load + 1); }}>
                <label>CN code<select value={l.cn} title={describe(l.cn)} onChange={(e) => lot({ cn: e.target.value })}>{STEEL_OPTIONS}</select></label>
                <div className="row two-up">
                  <Num label="Tonnes used" value={l.tonnes} set={(tonnes) => lot({ tonnes })} />
                  <label>Made in<select value={l.origin} onChange={(e) => lot({ origin: e.target.value })}>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</select></label>
                </div>
                <label className="tick"><input type="checkbox" checked={l.source === "verified"} onChange={(e) => lot({ source: e.target.checked ? "verified" : "default" })} />The mill gave us a CBAM report from an EU-accredited verifier</label>
                {l.source === "verified" && <>
                  <label>Mill<input value={l.supplier} maxLength={120} onChange={(e) => lot({ supplier: e.target.value })} /></label>
                  <div className="row two-up">
                    <Num label="Emissions, t CO₂e per t" value={l.see} nullable set={(see) => lot({ see })} />
                    <Num label="Free allocation, t CO₂e per t" value={l.sefa} nullable set={(sefa) => lot({ sefa })} />
                  </div>
                </>}
              </Entry>
            );
          })}
          <div className="add">
            <button className="link" onClick={() => family({ steel: [...f.steel, { cn: "72139149", origin: "India", tonnes: 0, source: "default", see: null, sefa: null, supplier: "" }] })}>Add steel</button>
            <Paste what="steel" columns="CN code, tonnes used, country" read={pasteSteel} use={(steel) => family({ steel })} />
          </div>
        </div>}

        {step === 2 && <div className="page">
          <p className="help">Leave electricity out: Europe doesn&apos;t count it for these products. List generators and vehicles so the verifier sees where the fuel went, though they don&apos;t count either.</p>
          {p.fuels.map((x, i) => {
            const def = fuelById(x.fuel);
            const metered = x.unit === "MMBtu" || x.unit === "SCM";
            return (
              <Entry key={`${load}-fuel-${i}`} label={`fuel ${i + 1}, ${def.name}`} big={`${num(x.qty)} ${x.unit}`} small={`${def.name} · ${USES[x.use]}`} blank={!x.qty} remove={() => { set({ fuels: drop(p.fuels, i) }); setLoad(load + 1); }}>
                <label>Fuel<select value={x.fuel} onChange={(e) => fuel(i, { fuel: e.target.value, unit: fuelById(e.target.value).units[0], ncv: null, ef: null })}>{FUELS.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
                <div className="row two-up">
                  <Num label="Quantity" value={x.qty} set={(qty) => fuel(i, { qty })} />
                  <label>Unit<select value={x.unit} onChange={(e) => fuel(i, { unit: e.target.value as Unit })}>{def.units.map((u) => <option key={u}>{u}</option>)}</select></label>
                  <label>Used for<select value={x.use} onChange={(e) => fuel(i, { use: e.target.value as Use })}>{Object.entries(USES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label>Which family<select value={x.family} onChange={(e) => fuel(i, { family: e.target.value })}><option value="all">All, shared by tonnes</option>{p.families.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
                </div>
                <details className="more" open={x.fuel === "other" || undefined}>
                  <summary>Factors</summary>
                  {def.note && <p className="help">{def.note}</p>}
                  <div className="row two-up">
                    {!metered && <Num label={`Heat value, GJ per t (EU: ${def.ncv || "none"})`} value={x.ncv} nullable set={(ncv) => fuel(i, { ncv })} />}
                    <Num label={`t CO₂ per TJ (EU: ${def.ef || "none"})`} value={x.ef} nullable set={(ef) => fuel(i, { ef })} />
                  </div>
                </details>
              </Entry>
            );
          })}
          <div className="add">
            <button className="link" onClick={() => set({ fuels: [...p.fuels, { fuel: "gas", qty: 0, unit: "MMBtu", use: "process", family: "all", ncv: null, ef: null }] })}>Add a fuel</button>
            <Paste what="fuel" columns="fuel, quantity, unit" read={pasteFuels} use={(fuels) => set({ fuels })} />
          </div>
        </div>}

        {step === 3 && <div className="page">
          <div className="row two-up">
            <Num label="Verification cost a year, ₹" value={p.verifyInr} set={(verifyInr) => set({ verifyInr })} hint="₹10 lakh is a press figure. Get a quote" />
            <label>TRACE refund you expect<select value={p.subsidyPct} onChange={(e) => set({ subsidyPct: Number(e.target.value) })}><option value={0}>None</option>{![0, 80, 95].includes(p.subsidyPct) && <option value={p.subsidyPct}>{p.subsidyPct}%</option>}<option value={80}>80% (medium)</option><option value={95}>95% (micro or small)</option></select><small>Up to, and paid afterwards</small></label>
          </div>
          <details className="more">
            <summary>Year, carbon price and exchange rate</summary>
            <div className="row two-up">
              <label>Year<select value={p.year} onChange={(e) => set({ year: Number(e.target.value) as Year })}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
              <Num label="Price per certificate, €" value={p.price} set={(price) => set({ price })} hint="€82.32 was the EU's price for July to September 2026" />
              <Num label="Rupees per euro" value={p.inrPerEur} set={(inrPerEur) => set({ inrPerEur })} hint="European Central Bank, 4 December 2026" />
              <label>Plant name<input value={p.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
            </div>
          </details>
        </div>}

        {step === 4 && <div className="page">
          <Slip plant={p} r={r} onWeigh={onWeigh} />
          {r.verdict !== "incomplete" && <MillBars plant={p} result={r} />}
          <details className="more">
            <summary>Papers the verifier will ask for ({EVIDENCE.filter((e) => p.evidence[e.id]).length} of {EVIDENCE.length})</summary>
            <ul className="papers">
              {EVIDENCE.map((e) => <li key={e.id}><label className="tick"><input type="checkbox" checked={!!p.evidence[e.id]} onChange={(x) => set({ evidence: { ...p.evidence, [e.id]: x.target.checked } })} /><span>{e.text}<small>{e.why}</small></span></label></li>)}
            </ul>
          </details>
        </div>}

        <div className="turn">
          {step > 0 && <button className="btn ghost" onClick={() => go(step - 1)}>Back</button>}
          {step < 4 && <button className="btn" onClick={() => go(step + 1)}>{step === 3 ? "See my answer" : "Next"}</button>}
        </div>
        <details className="more keep">
          <summary>Save, open or start again</summary>
          <div className="actions">
            <button className="btn small ghost" onClick={() => download("carbonslip.json", JSON.stringify(p, null, 1), "application/json")}>Save to a file</button>
            <label className="btn small ghost file">Open a file<input type="file" accept=".json,application/json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label>
            <button className="btn small ghost" onClick={() => replaceOk() && replace(emptyPlant())}>Start empty</button>
            {!isUntouchedDemo(p) && <button className="btn small ghost" onClick={() => replaceOk() && replace(DEMO)}>Load the demo</button>}
          </div>
        </details>
        <p className="quiet" role="status">{msg} {saved ? "Your figures stay in this browser. Nothing is sent to us." : "This browser won't save your figures. Use “Save to a file” before you leave."}</p>
      </div>
      {step < 4 && (
        <aside className="live" aria-label="Your answer">
          <div aria-live="polite">
            <p className={`verdict ${r.verdict}`}>{HEAD[r.verdict]}</p>
            {r.verdict === "incomplete" ? <p>{fix?.text}</p> : <p className="figure"><Rolling value={r.saving} /><span>your buyer could save a year{p.demo ? ", made-up example" : ""}</span></p>}
          </div>
        </aside>
      )}
    </section>
  );
}
