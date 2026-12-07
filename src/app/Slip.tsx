"use client";
import { useEffect, useRef, useState } from "react";
import { download } from "@/lib/download";
import type { Plant, Result, Verdict } from "@/lib/engine";
import { eur, inr, pct, t } from "@/lib/format";
import { spaced } from "@/lib/rules";

const HEAD: Record<Verdict, string> = { pays: "Worth verifying", close: "Too close to call", no: "Don't verify yet", incomplete: "Not enough data" };

function why(r: Result): string {
  const cost = eur(r.costNet);
  switch (r.verdict) {
    case "pays": return `Your real numbers could save your EU buyer about ${eur(r.saving)} a year. Verification would cost you about ${cost}, so agree your share of the saving first.`;
    case "close": return `The saving is about ${eur(r.saving)} a year and verification about ${cost}. Small errors in your records could flip the answer.`;
    case "no": return r.saving > 0 ? `Your real numbers would save only about ${eur(r.saving)} a year. Verification would cost about ${cost}.` : "Your real numbers come out no better than the EU's default, so verification would gain nothing.";
    default: return "Fix the points below to get an answer.";
  }
}

function Rolling({ value }: { value: number }) {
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
  return <b ref={ref} key={value}>{eur(value)}</b>;
}

export default function Slip({ plant: p, r }: { plant: Plant; r: Result }) {
  const [failed, setFailed] = useState(false);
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
      <div aria-live="polite"><p className={`verdict ${r.verdict}`}>{HEAD[r.verdict]}</p><p className="why">{why(r)}</p></div>

      {r.verdict !== "incomplete" && (
        <>
          <dl className="sum">
            <div><dt>Buyer&apos;s cost on EU defaults</dt><dd><Rolling value={r.defaultCost} /></dd></div>
            <div><dt>Buyer&apos;s cost with your numbers where they help</dt><dd><Rolling value={r.bestCost} /></dd></div>
            <div className="total"><dt>Saving a year</dt><dd><Rolling value={r.saving} /></dd></div>
          </dl>
          <p className="quiet">Between {eur(r.savingLow)} and {eur(r.savingHigh)} if fuel is 20% out, steel 3% out and the price moves 20%.{p.subsidyPct === 0 && p.verifyInr > 0 ? ` Verification is ${inr(p.verifyInr)} before any TRACE refund.` : ""}</p>
          <div className="actions">
            <button className="btn" onClick={() => void pack()}>Get the verifier pack</button>
            <button className="btn ghost" onClick={() => print()}>Print this slip</button>
          </div>
          {failed && <p role="alert">The file couldn&apos;t be made. Reload the page and try again.</p>}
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

      <p className="quiet">An estimate. Not verified, and not for a CBAM declaration. Your buyer must import over 50 tonnes of CBAM goods a year for any of this to apply.</p>
    </aside>
  );
}
