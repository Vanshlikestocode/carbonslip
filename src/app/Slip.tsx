"use client";
import { useEffect, useState } from "react";
import Rolling from "./Rolling";
import type { Weigh } from "./scene";
import { download } from "@/lib/download";
import { breakEven, verdictAt, type Plant, type Result, type Verdict } from "@/lib/engine";
import { eur, inr, pct, t } from "@/lib/format";
import { spaced } from "@/lib/rules";

export const HEAD: Record<Verdict, string> = { pays: "Worth verifying", close: "Too close to call", no: "Don't verify yet", incomplete: "Not enough data" };

const num = (n: number) => Math.round(n).toLocaleString("en-IN");

function why(v: Verdict, saving: number, cost: number, better: boolean): string {
  switch (v) {
    case "pays": return `You pay the verifier, but your buyer gets the saving. Ask for at least ${Math.max(1, Math.ceil((cost / saving) * 100))}% of it in your price.`;
    case "close": return "Small errors in your records could flip the answer. Check them before you pay anyone.";
    case "no": return better ? "The saving doesn't cover the bill. Let your buyer use Europe's guess." : "Europe's guess is already the better deal. Let your buyer use it.";
    default: return "Fix the points below to get an answer.";
  }
}

export default function Slip({ plant: p, r, onWeigh }: { plant: Plant; r: Result; onWeigh: (w: Weigh | null) => void }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [bad, setBad] = useState(false);
  const [tonnes, setTonnes] = useState(r.euTonnes);
  const k = r.euTonnes > 0 ? tonnes / r.euTonnes : 0, base = bad ? r.savingLow : r.saving, saving = base * k;
  const v = verdictAt(r, k), known = v !== "incomplete", cost = r.costNet;
  // The most it could send without selling more of any product than it makes, and the tonnes that pay even in the bad case.
  const most = r.euTonnes * Math.max(1, Math.min(...r.goods.filter((g) => g.good.eu > 0).map((g) => g.good.made / g.good.eu), 1e9)), even = breakEven(r.savingLow, cost, r.euTonnes);
  const guessing = bad || tonnes !== r.euTonnes;
  useEffect(() => { onWeigh(known ? { saving, cost } : null); }, [onWeigh, known, saving, cost]);
  useEffect(() => () => onWeigh(null), [onWeigh]);
  const own = r.families.filter((f) => f.made > 0 && f.see > 0);
  async function pack() {
    try {
      const { makePack } = await import("@/lib/pack");
      const bytes = makePack(p, new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
      download(p.demo ? "carbonslip-pack-DEMO.xlsx" : "carbonslip-pack.xlsx", bytes as BlobPart, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <aside className="slip" aria-label="Your answer">
      <p className="sliphead"><span>{p.demo ? "Demo plant, made-up figures" : p.name || "Your plant"}</span><span>{p.year}</span></p>
      <div aria-live="polite"><p className={`verdict ${v}`} key={v}>{HEAD[v]}</p><p className="why">{why(v, saving, cost, base > 0)}</p></div>

      {r.verdict !== "incomplete" && (
        <>
          <dl className="pans">
            <div><dt>Verifier&apos;s bill{r.costGross > cost ? ` after refund. You pay ${eur(r.costGross)} first` : ""}</dt><dd><Rolling value={cost} /></dd></div>
            <div><dt>Buyer&apos;s saving a year{p.demo ? ", made-up" : ""}</dt><dd><Rolling value={saving} /></dd></div>
          </dl>
          <div className="whatif">
            <label className="scrap"><span>Tonnes to the EU a year <b>{num(tonnes)}</b></span><input type="range" min={0} max={most} step={Math.max(1, Math.round(most / 200))} value={tonnes} onChange={(e) => setTonnes(Number(e.target.value))} /></label>
            <p>{even > most ? (base > 0 ? `${num(most)} tonnes is the most you could send in today's mix, and it isn't a safe bet.` : "Sending more won't help.") : <>It safely pays from <b>{num(Math.ceil(even))} tonnes</b>.</>}{tonnes !== r.euTonnes && <> <button className="link" onClick={() => setTonnes(r.euTonnes)}>Back to your {num(r.euTonnes)}</button></>}</p>
            <label className="tick"><input type="checkbox" checked={bad} onChange={(e) => setBad(e.target.checked)} />Show me the bad case: 20% more fuel, 3% more steel, carbon price down 20%</label>
          </div>
          {guessing && <p className="guessing"><b>What if:</b> {num(tonnes)} tonnes to the EU{bad ? ", in the bad case" : ""}. The working uses your own {num(r.euTonnes)} tonnes.</p>}
          <div className="actions">
            <button className="btn" onClick={() => void pack()}>Get the verifier pack</button>
            <button className="btn ghost" onClick={() => print()}>Print this slip</button>
          </div>
          {failed && <p role="alert">The file couldn&apos;t be made. Reload the page and try again.</p>}
          <p className="quiet">The workbook a verifier asks for, filled in with your figures. Free while we test. ₹14,999 a plant a year is the planned price.</p>
        </>
      )}
      {known && <button className="link fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide the working" : `Show the working${r.notes.length ? ` and ${r.notes.length} ${r.notes.length > 1 ? "things" : "thing"} to check` : ""}`}</button>}
      <div className={known && !open ? "working shut" : "working"}>
      {known && (
        <>
          <dl className="sum">
            <div><dt>Buyer&apos;s cost on EU defaults</dt><dd><Rolling value={r.defaultCost} /></dd></div>
            <div><dt>Buyer&apos;s cost with your numbers where they help</dt><dd><Rolling value={r.bestCost} /></dd></div>
            <div className="total"><dt>Saving a year</dt><dd><Rolling value={r.saving} /></dd></div>
          </dl>
          <p className="quiet">Between {eur(r.savingLow)} and {eur(r.savingHigh)} if fuel is 20% out, steel 3% out and the price moves 20%.{p.subsidyPct === 0 && p.verifyInr > 0 ? ` Verification is ${inr(p.verifyInr)} before any TRACE refund.` : ""}</p>
          <table>
            <caption>What your buyer pays per tonne</caption>
            <thead><tr><th scope="col">CN code</th><th scope="col">Default</th><th scope="col">Yours</th><th scope="col">Better by</th></tr></thead>
            <tbody>{r.goods.map((g) => (
              <tr key={g.good.cn} className={g.saving > 0 ? "good" : "bad"}>
                <th scope="row">{spaced(g.good.cn)}</th><td>{eur(g.defNet * p.price)}</td><td>{eur(g.actNet * p.price)}</td><td>{eur(g.savingEur)}</td>
              </tr>))}</tbody>
          </table>
          <p className="quiet">Where &ldquo;better by&rdquo; is negative, your buyer should keep the default for that product.</p>
          {own.map((f) => (
            <div className="split" key={f.family.id}>
              <p><b>{f.family.name}</b> <span>{t(f.see)} t CO₂e per tonne</span></p>
              <div className="track" aria-hidden="true"><i style={{ width: `${Math.max(f.ownShare * 100, 0.8)}%` }} /></div>
              <p className="quiet"><span className="heat">{pct(f.ownShare)} your fuel</span>, {pct(1 - f.ownShare)} bought steel.{f.ownShare < 0.1 && f.own > 0 && ` Burning no fuel at all would change the cost by only ${eur(f.own * p.price)} a tonne.`}</p>
            </div>
          ))}
        </>
      )}

      {r.notes.length > 0 && <ul className="notes">{r.notes.map((n) => <li key={n.text} className={`note-${n.level}`}><b>{n.level === "stop" ? "Fix" : "Check"}</b> {n.text}</li>)}</ul>}
      </div>

      <p className="quiet">An estimate. Not verified, and not for a CBAM declaration. Your buyer must import over 50 tonnes of CBAM goods a year for any of this to apply.</p>
    </aside>
  );
}
