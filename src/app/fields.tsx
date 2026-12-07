"use client";
import { useId, useState } from "react";
import type { Pasted } from "@/lib/plant";

type NumProps = { label: string; hint?: string } & (
  | { value: number; nullable?: false; set: (n: number) => void }
  | { value: number | null; nullable: true; set: (n: number | null) => void });

export function Num(props: NumProps) {
  const [draft, setDraft] = useState<string | null>(null); // what is being typed, e.g. "0."
  const hint = useId();
  const shown = props.nullable ? (props.value ?? "") : props.value || "";
  const bad = draft !== null && draft !== "" && !(Number(draft) >= 0 && Number(draft) <= 1e9);
  return (
    <label>{props.label}
      <input type="number" min={0} max={1e9} step="any" inputMode="decimal" value={draft ?? shown} aria-invalid={bad || undefined} aria-describedby={props.hint ? hint : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value === "") { if (props.nullable) props.set(null); else props.set(0); }
          else if (n >= 0 && n <= 1e9) props.set(n);
        }}
        onBlur={() => setDraft(null)} />
      {props.hint && <small id={hint}>{props.hint}</small>}
    </label>
  );
}

export function Paste<T>({ what, columns, read, use }: { what: string; columns: string; read: (s: string) => Pasted<T>; use: (rows: T[]) => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <details className="paste">
      <summary>Paste {what} from Excel</summary>
      <label>Columns: {columns}<textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label className="btn small ghost file">Or pick a CSV<input type="file" accept=".csv,.tsv,.txt" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) { if (f.size > 1_000_000) setMsg("That file is too big."); else setText(await f.text()); }
      }} /></label>
      <button className="btn small" onClick={() => {
        const { rows, skipped } = read(text);
        if (rows.length) { use(rows); setText(""); }
        setMsg(`${rows.length ? `Replaced with ${rows.length} ${rows.length === 1 ? "row" : "rows"}; repeats were added up.` : "No rows could be read."}${skipped.length ? ` Skipped: ${skipped.slice(0, 3).join(" | ")}${skipped.length > 3 ? ` and ${skipped.length - 3} more` : ""}` : ""}`);
      }}>Use these rows</button>
      <p role="status" className="quiet">{msg}</p>
    </details>
  );
}
