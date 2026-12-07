"use client";
import { useMemo, useState } from "react";
import MillChart from "./MillChart";
import Slip from "./Slip";
import { Num, Paste } from "./fields";
import { download } from "@/lib/download";
import { run, type Family, type FuelRow, type Plant, type SteelLot } from "@/lib/engine";
import { DEMO, emptyPlant, EVIDENCE, isUntouchedDemo, newFamily, parsePlant, pasteFuels, pasteGoods, pasteSteel } from "@/lib/plant";
import { describe, fuelById, FUELS, GOODS, ORIGINS, spaced, STEELS, USES, YEARS, type Unit, type Use, type Year } from "@/lib/rules";
import { setPlant, usePlant, useSaved } from "@/lib/store";

const short = (s: string) => (s.length > 70 ? s.slice(0, 68) + "…" : s);
const options = (codes: string[]) => codes.map((c) => <option key={c} value={c}>{spaced(c)}: {short(describe(c))}</option>);
const GOOD_OPTIONS = options(GOODS);
const STEEL_OPTIONS = options(STEELS);
const put = <T,>(xs: T[], i: number, x: Partial<T>) => xs.map((y, j) => (j === i ? { ...y, ...x } : y));
const drop = <T,>(xs: T[], i: number) => xs.filter((_, j) => j !== i);

export default function Check() {
  const p = usePlant();
  const saved = useSaved();
  const r = useMemo(() => run(p), [p]);
  const [msg, setMsg] = useState("");
  const set = (x: Partial<Plant>) => setPlant({ ...p, ...x });
  const family = (i: number, x: Partial<Family>) => set({ families: put(p.families, i, x) });
  const fuel = (i: number, x: Partial<FuelRow>) => set({ fuels: put(p.fuels, i, x) });
  const replaceOk = () => isUntouchedDemo(p) || confirm("This replaces the figures you've entered. Carry on?");

  async function open(file: File | undefined) {
    if (!file) return;
    let next: Plant | null = null;
    try {
      if (file.size < 1_000_000) next = parsePlant(JSON.parse(await file.text()));
    } catch { /* handled below */ }
    if (!next) return setMsg("That isn't a Carbonslip file.");
    if (!replaceOk()) return;
    setPlant(next);
    setMsg(`Opened ${file.name}.`);
  }

  function addFamily() {
    const n = Math.max(0, ...p.families.map((f) => Number(f.id.slice(1)) || 0)) + 1;
    const free = GOODS.find((c) => c === "73261990" && !p.families.some((f) => f.goods.some((g) => g.cn === c)))
      ?? GOODS.find((c) => !p.families.some((f) => f.goods.some((g) => g.cn === c)))!;
    const f = newFamily(n);
    f.goods[0].cn = free;
    set({ families: [...p.families, f] });
  }

  return (
    <section className="check" id="check" aria-labelledby="check-h">
      <Slip plant={p} r={r} />
      <div className="form" onClick={(e) => {
        // A removed row takes the focus with it, so move it to the next "Add" button.
        const x = e.target as HTMLElement;
        if (!x.matches(".x")) return;
        [...e.currentTarget.querySelectorAll<HTMLElement>(".add > .link")].find((a) => x.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)?.focus();
      }}>
        <div className="bar">
          <h2 id="check-h">{p.demo ? "Demo plant" : "Your plant"}</h2>
          {p.demo && <p className="demo">Every figure here is made up. Change any of them, or start with your own.</p>}
          <div className="actions">
            <button className="btn small" onClick={() => replaceOk() && setPlant(emptyPlant())}>Start empty</button>
            {p.demo && !isUntouchedDemo(p) && <button className="btn small ghost" onClick={() => set({ demo: false })}>These are my own figures</button>}
            {!isUntouchedDemo(p) && <button className="btn small ghost" onClick={() => replaceOk() && setPlant(DEMO)}>Load the demo</button>}
            <button className="btn small ghost" onClick={() => download("carbonslip.json", JSON.stringify(p, null, 1), "application/json")}>Save to a file</button>
            <label className="btn small ghost file">Open a file<input type="file" accept=".json,application/json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label>
          </div>
          <p className="quiet" role="status">{msg} {saved ? "Your figures stay in this browser. Nothing is sent to us." : "This browser won't save your figures. Use “Save to a file” before you leave."}</p>
          <div className="pair">
            <label>Plant name<input value={p.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
            <label>Year<select value={p.year} onChange={(e) => set({ year: Number(e.target.value) as Year })}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></label>
          </div>
        </div>

        <h3>1. What you make, and the steel it&apos;s made from</h3>
        <p className="help">Put products made from the same steel in one family. Count everything you made in the year, not only EU orders, and steel <em>used</em>: opening stock, plus bought, minus closing stock.</p>
        {p.families.map((f, i) => (
          <fieldset key={f.id} className="family">
            <legend>Family {i + 1}</legend>
            <div className="pair">
              <label>Family name<input value={f.name} maxLength={60} onChange={(e) => family(i, { name: e.target.value })} /></label>
              {p.families.length > 1 && <button className="link" onClick={() => set({ families: drop(p.families, i), fuels: p.fuels.map((x) => (x.family === f.id ? { ...x, family: "all" } : x)) })}>Remove family</button>}
            </div>
            <h4>Products</h4>
            {f.goods.map((g, j) => (
              <div className="row goods" key={j} role="group" aria-label={`Product ${j + 1}, ${spaced(g.cn)}`}>
                <label>CN code<select value={g.cn} title={describe(g.cn)} onChange={(e) => family(i, { goods: put(f.goods, j, { cn: e.target.value }) })}>{GOOD_OPTIONS}</select></label>
                <Num label="Tonnes made" value={g.made} set={(made) => family(i, { goods: put(f.goods, j, { made }) })} />
                <Num label="Tonnes to EU" value={g.eu} set={(eu) => family(i, { goods: put(f.goods, j, { eu }) })} />
                <button className="x" aria-label={`Remove product ${spaced(g.cn)}`} onClick={() => family(i, { goods: drop(f.goods, j) })}>×</button>
              </div>
            ))}
            <div className="add">
              <button className="link" onClick={() => family(i, { goods: [...f.goods, { cn: GOODS.find((c) => !p.families.some((x) => x.goods.some((g) => g.cn === c))) ?? GOODS[0], made: 0, eu: 0 }] })}>Add a product</button>
              <Paste what="products" columns="CN code, tonnes made, tonnes to EU" read={pasteGoods} use={(goods) => family(i, { goods })} />
            </div>
            <h4>Steel used</h4>
            {f.steel.map((l, j) => {
              const lot = (x: Partial<SteelLot>) => family(i, { steel: put(f.steel, j, x) });
              return (
                <div className="lot" key={j} role="group" aria-label={`Steel ${j + 1}, ${spaced(l.cn)}`}>
                  <div className="row steel">
                    <label>CN code<select value={l.cn} title={describe(l.cn)} onChange={(e) => lot({ cn: e.target.value })}>{STEEL_OPTIONS}</select></label>
                    <Num label="Tonnes used" value={l.tonnes} set={(tonnes) => lot({ tonnes })} />
                    <label>Made in<select value={l.origin} onChange={(e) => lot({ origin: e.target.value })}>{ORIGINS.map((o) => <option key={o}>{o}</option>)}</select></label>
                    <button className="x" aria-label={`Remove steel ${spaced(l.cn)}`} onClick={() => family(i, { steel: drop(f.steel, j) })}>×</button>
                  </div>
                  <label className="tick"><input type="checkbox" checked={l.source === "verified"} onChange={(e) => lot({ source: e.target.checked ? "verified" : "default" })} />The mill gave us a CBAM report from an EU-accredited verifier</label>
                  {l.source === "verified" && (
                    <div className="row mill">
                      <label>Mill<input value={l.supplier} maxLength={120} onChange={(e) => lot({ supplier: e.target.value })} /></label>
                      <Num label="Emissions, t CO₂e per t" value={l.see} nullable set={(see) => lot({ see })} />
                      <Num label="Free allocation, t CO₂e per t" value={l.sefa} nullable set={(sefa) => lot({ sefa })} />
                    </div>
                  )}
                </div>
              );
            })}
            <div className="add">
              <button className="link" onClick={() => family(i, { steel: [...f.steel, { cn: "72139149", origin: "India", tonnes: 0, source: "default", see: null, sefa: null, supplier: "" }] })}>Add steel</button>
              <Paste what="steel" columns="CN code, tonnes used, country" read={pasteSteel} use={(steel) => family(i, { steel })} />
            </div>
          </fieldset>
        ))}
        {p.families.length < 20 && <button className="btn small ghost" onClick={addFamily}>Add a product family</button>}

        <h3>2. Fuel you burned</h3>
        <p className="help">Leave electricity out: the EU doesn&apos;t count it for these products. Generators, vehicles and plating don&apos;t count either, but list them so the verifier sees where the fuel went.</p>
        {p.fuels.map((f, i) => {
          const def = fuelById(f.fuel);
          return (
            <div className="lot" key={i} role="group" aria-label={`Fuel ${i + 1}, ${def.name}`}>
              <div className="row fuel">
                <label>Fuel<select value={f.fuel} onChange={(e) => fuel(i, { fuel: e.target.value, unit: fuelById(e.target.value).units[0], ncv: null, ef: null })}>{FUELS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <Num label="Quantity" value={f.qty} set={(qty) => fuel(i, { qty })} />
                <label>Unit<select value={f.unit} onChange={(e) => fuel(i, { unit: e.target.value as Unit })}>{def.units.map((u) => <option key={u}>{u}</option>)}</select></label>
                <label>Used for<select value={f.use} onChange={(e) => fuel(i, { use: e.target.value as Use })}>{Object.entries(USES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <label>Which family<select value={f.family} onChange={(e) => fuel(i, { family: e.target.value })}><option value="all">All, shared by tonnes</option>{p.families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                <button className="x" aria-label={`Remove ${def.name}`} onClick={() => set({ fuels: drop(p.fuels, i) })}>×</button>
              </div>
              <details open={f.fuel === "other" || undefined}>
                <summary>Factors</summary>
                {def.note && <p className="help">{def.note}</p>}
                <div className="row mill">
                  {f.unit !== "MMBtu" && f.unit !== "SCM" && <Num label={`Heat value, GJ per t (EU: ${def.ncv || "none"})`} value={f.ncv} nullable set={(ncv) => fuel(i, { ncv })} />}
                  <Num label={`t CO₂ per TJ (EU: ${def.ef || "none"})`} value={f.ef} nullable set={(ef) => fuel(i, { ef })} />
                </div>
              </details>
            </div>
          );
        })}
        <div className="add">
          <button className="link" onClick={() => set({ fuels: [...p.fuels, { fuel: "gas", qty: 0, unit: "MMBtu", use: "process", family: "all", ncv: null, ef: null }] })}>Add a fuel</button>
          <Paste what="fuel" columns="fuel, quantity, unit" read={pasteFuels} use={(fuels) => set({ fuels })} />
        </div>

        <h3>3. Money</h3>
        <div className="row money">
          <Num label="Price per certificate, €" value={p.price} set={(price) => set({ price })} hint="€82.32 was the EU's price for July to September 2026" />
          <Num label="Rupees per euro" value={p.inrPerEur} set={(inrPerEur) => set({ inrPerEur })} hint="European Central Bank, 4 December 2026" />
          <Num label="Verification cost a year, ₹" value={p.verifyInr} set={(verifyInr) => set({ verifyInr })} hint="₹10 lakh is a press figure. Get a quote" />
          <label>TRACE refund you expect<select value={p.subsidyPct} onChange={(e) => set({ subsidyPct: Number(e.target.value) })}><option value={0}>None</option>{![0, 80, 95].includes(p.subsidyPct) && <option value={p.subsidyPct}>{p.subsidyPct}%</option>}<option value={80}>80% (medium)</option><option value={95}>95% (micro or small)</option></select><small>Up to, and paid afterwards</small></label>
        </div>

        <h3>4. Papers the verifier will ask for</h3>
        <ul className="papers">
          {EVIDENCE.map((e) => (
            <li key={e.id}><label className="tick"><input type="checkbox" checked={!!p.evidence[e.id]} onChange={(x) => set({ evidence: { ...p.evidence, [e.id]: x.target.checked } })} /><span>{e.text}<small>{e.why}</small></span></label></li>
          ))}
        </ul>
        <MillChart plant={p} result={r} />
      </div>
    </section>
  );
}
