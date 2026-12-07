import { run, type Plant } from "./engine";
import { EVIDENCE } from "./plant";
import { CBAM_FACTOR, CSCF, describe, fuelById, MARKUP, spaced, tjPerUnit, USES } from "./rules";
import { workbook, type Cell, type Sheet } from "./xlsx";

const head = (...xs: string[]): Cell[] => xs.map((h) => ({ h }));
export const NOT_VERIFIED = "NOT VERIFIED AND NOT DECLARABLE. Prepared from the plant's own entries. An EU-accredited verifier must check it before any figure is used in a CBAM declaration.";

export function packSheets(p: Plant, today: string): Sheet[] {
  const r = run(p);
  const k = CBAM_FACTOR[p.year] * CSCF;
  const title = p.demo ? `${p.name}. DEMO DATA: every input is invented` : p.name || "Unnamed plant";

  // Every sheet's data starts on row 5, so the cross-sheet formulas can be read by eye.
  const top = (name: string): Cell[][] => [[{ b: `${name}: ${title}` }], [NOT_VERIFIED], []];

  const fuel: Cell[][] = [...top("Fuel"), head("Fuel", "Quantity", "Unit", "TJ per unit", "t CO2 per TJ", "Used for", "Counted? (1 = yes)", "Process", "t CO2 counted", "Basis"),
    ...r.fuels.map((c, i): Cell[] => {
      const n = i + 5;
      const perUnit = tjPerUnit(fuelById(c.row.fuel), c.row.unit, c.ncv);
      return [fuelById(c.row.fuel).name, c.row.qty, c.row.unit, perUnit, c.ef, USES[c.row.use], c.row.use === "process" ? 1 : 0, c.row.family === "all" ? "All" : c.row.family,
        { f: `B${n}*D${n}*E${n}*G${n}`, v: c.counted },
        (c.row.ncv !== null && c.row.unit !== "MMBtu" && c.row.unit !== "SCM") || c.row.ef !== null ? "Plant's own factor: evidence needed" : "Reg. 2025/2547, Annex II, G" + (c.row.unit === "litre" || c.row.unit === "SCM" || c.row.unit === "MMBtu" ? "; unit conversion is an assumption" : "")];
    })];

  const lots = r.families.flatMap((f) => f.lots.map((l) => ({ ...l, id: f.family.id })));
  const steel: Cell[][] = [...top("Steel used"), head("Process", "CN code", "Description", "Country", "Tonnes used", "EU default (t CO2e/t)", "Mark-up", "Emissions used (t CO2e/t)", "Free allocation used (t CO2e/t)", "Emissions (t CO2e)", "Free allocation (t CO2e)", "Basis", "Supplier"),
    ...lots.map((l, i): Cell[] => {
      const n = i + 5;
      return [l.id, spaced(l.lot.cn), describe(l.lot.cn), l.lot.origin, l.lot.tonnes, l.base, l.usedDefault ? { f: "'Result'!$L$5", v: MARKUP[p.year] } : 0,
        l.usedDefault ? { f: `F${n}*(1+G${n})`, v: l.see } : l.see, l.usedDefault ? { f: `${l.sefa / k}*'Result'!$H$5`, v: l.sefa } : l.sefa,
        { f: `E${n}*H${n}`, v: l.lot.tonnes * l.see }, { f: `E${n}*I${n}`, v: l.lot.tonnes * l.sefa },
        l.usedDefault ? `EU default, table: ${l.table} (Reg. 2025/2621 as corrected by 2026/1740); benchmark column B${l.route ? `, route ${l.route}` : ""}` : l.see === 0 && l.base === 0 ? "Counts as zero: EU or exempt origin" : "Mill's verification report: must be supplied",
        l.lot.supplier];
    })];

  const goods = r.families.flatMap((f) => f.goods.map((g) => ({ ...g, fam: f })));
  const output: Cell[][] = [...top("Output"), head("Process", "Process name", "CN code", "Description", "Tonnes made", "Tonnes to EU"),
    ...goods.map((g): Cell[] => [g.fam.family.id, g.fam.family.name, spaced(g.good.cn), describe(g.good.cn), g.good.made, g.good.eu])];

  const oEnd = 4 + goods.length;
  const fEnd = Math.max(5, 4 + r.fuels.length);
  const sEnd = Math.max(5, 4 + lots.length);
  const range = (s: string, c: string, end: number) => `'${s}'!$${c}$5:$${c}$${end}`;
  const O = (c: string) => range("Output", c, oEnd);
  const F = (c: string) => range("Fuel", c, fEnd);
  const S = (c: string) => range("Steel used", c, sEnd);
  const result: Cell[][] = [...top("Result"), head("Process", "CN code", "Process tonnes", "Own emissions (t CO2e/t)", "Steel emissions (t CO2e/t)", "ACTUAL emissions (t CO2e/t)", "Benchmark A", "CBAM factor x CSCF", "ACTUAL free allocation", "ACTUAL certificates per t", "EU default", "Mark-up", "Benchmark B", "DEFAULT certificates per t", "EUR per certificate", "Saving per t (EUR)", "Tonnes to EU", "Saving (EUR)"),
    ...goods.map((g, i): Cell[] => {
      const n = i + 5;
      return [g.fam.family.id, spaced(g.good.cn),
        { f: `SUMIF(${O("A")},A${n},${O("E")})`, v: g.fam.made },
        { f: `IF(C${n}=0,0,(SUMIF(${F("H")},A${n},${F("I")})+SUMIF(${F("H")},"All",${F("I")})*C${n}/SUM(${O("E")}))/C${n})`, v: g.fam.own },
        { f: `IF(C${n}=0,0,SUMIF(${S("A")},A${n},${S("J")})/C${n})`, v: g.fam.bought },
        { f: `ROUND(D${n}+E${n},5)`, v: g.actSee }, g.bmA, i ? { f: "$H$5", v: k } : k,
        { f: `G${n}*H${n}+IF(C${n}=0,0,SUMIF(${S("A")},A${n},${S("K")})/C${n})`, v: g.actSefa },
        { f: `MAX(0,F${n}-I${n})`, v: g.actNet }, g.defBase, i ? { f: "$L$5", v: MARKUP[p.year] } : MARKUP[p.year], g.bmB,
        { f: `MAX(0,K${n}*(1+L${n})-M${n}*H${n})`, v: g.defNet }, i ? { f: "$O$5", v: p.price } : p.price,
        { f: `(N${n}-J${n})*O${n}`, v: g.savingEur }, { f: `'Output'!F${n}`, v: g.good.eu }, { f: `P${n}*Q${n}`, v: g.euSaving }];
    }),
    [], ["A negative saving means the EU default is cheaper for that product. The buyer may use defaults for it and actual values for the others."]];

  const words = { pays: "Verification looks worth paying for", close: "Too close to call", no: "Verification does not look worth paying for", incomplete: "Not enough data for an answer" }[r.verdict];
  const readme: Cell[][] = [[{ b: `Carbonslip working file: ${title}` }], [{ b: NOT_VERIFIED }], [`Made ${today}. Year ${p.year}. Law read 7 December 2026; default values are due for review by December 2027.`], [],
    [{ b: words }], [`Estimated saving for the EU buyer: EUR ${Math.round(r.saving).toLocaleString("en-IN")} a year (EUR ${Math.round(r.savingLow).toLocaleString("en-IN")} to ${Math.round(r.savingHigh).toLocaleString("en-IN")} if fuel is 20% out, steel 3% out and the price 20% out).`],
    [`Verification cost entered: INR ${p.verifyInr.toLocaleString("en-IN")}, of which ${p.subsidyPct}% assumed reimbursed.`], [],
    [{ b: "How to use this file" }], ["Blue figures were typed in or come from EU law. Black figures are formulas: click one to see how it was worked out. The text on this page doesn't change if you edit a figure."],
    ["Electricity is left out on purpose: only direct emissions count for these goods (Reg. 2023/956, Annex II)."],
    ["This is a working file, not the operator's emissions report. The verifier will ask for the report in the Commission's format (Reg. 2025/2547, Annex IV)."], [],
    [{ b: "Sources" }], ["Method: Reg. (EU) 2025/2547. Defaults: Reg. (EU) 2025/2621 as corrected by 2026/1740. Free allocation: Reg. (EU) 2025/2620; CSCF 100%, Decision (EU) 2026/1862. Certificate price: European Commission, or as entered."],
    ["Contains European Union data, reused under CC BY 4.0. Not endorsed by the European Union."]];

  const gaps: Cell[][] = [...top("Evidence and gaps"), head("Evidence", "Have it?", "Why it is needed"),
    ...EVIDENCE.map((e): Cell[] => [e.text, p.evidence[e.id] ? "Yes (says the plant)" : "MISSING", e.why]), [], head("Gap found in the entries", "Kind", ""),
    ...(r.notes.length ? r.notes.map((n): Cell[] => [n.text, n.level === "stop" ? "Must fix" : "Check", ""]) : [["None found by the automatic checks", "", ""] as Cell[]])];

  const shares = r.families.map((f): Cell[] => [f.family.id, f.family.name, `${Math.round(f.defaultShare * 100)}%`, `${Math.round(f.ownShare * 100)}%`, f.m]);
  const fuelTop = [...r.fuels].sort((a, b) => b.tj - a.tj).slice(0, 5).map((f) => fuelById(f.row.fuel).name).join(", ");
  const report: Cell[][] = [...top("Emissions report prep"), head("Item (Reg. 2025/2547, Annex IV, 1.1)", "What we have", "Still needed"),
    ["1. Operator and installation", p.demo ? "Demo" : p.name, "Registration number, English address, UN/LOCODE, coordinates, registry identifier"],
    ["2. Monitoring plan summary", `Processes: ${p.families.map((f) => `${f.id} ${f.name}`).join("; ")}. Fuels: ${fuelTop || "none"}`, "Non-CBAM processes, measurable heat in or out, zero-rated fuels"],
    ["7. Total direct emissions", { f: `SUM(${F("I")})`, v: r.totalEmissions }, "Verifier's check. Report in whole tonnes"],
    ["13, 31. Goods produced", "See Output", "Non-CBAM goods, if any"], ["15. Specific emissions per good", "See Result, column F", "Verifier's check"],
    ["16. Activity data and factors", "See Fuel", "Meter references and data gaps"], ["20 to 25. Bought-in steel", "See Steel used", "Producer, installation, production dates, route"],
    ["29, 30. Attribution", "Unmetered fuel shared by tonnes made", "Sub-meter data, if any"],
    ["35. Sector figures", "", "Reducing agent, Mn/Cr/Ni %, scrap per tonne, pre-consumer scrap %"], [],
    head("Process", "Name", "Emissions from default values", "Emissions from own fuel", "t steel per t made"), ...shares];

  return [
    { name: "Read first", widths: [120], rows: readme },
    { name: "Result", widths: [10, 14, ...Array(16).fill(13)], rows: result },
    { name: "Fuel", widths: [30, 12, 9, 12, 12, 30, 10, 10, 14, 50], rows: fuel },
    { name: "Steel used", widths: [10, 14, 50, 18, 11, 11, 9, 13, 13, 13, 13, 60, 24], rows: steel },
    { name: "Output", widths: [10, 24, 14, 70, 12, 12], rows: output },
    { name: "Emissions report prep", widths: [40, 50, 60, 24, 18], rows: report },
    { name: "Evidence and gaps", widths: [80, 22, 70], rows: gaps },
  ];
}

export const makePack = (p: Plant, today: string) => workbook(packSheets(p, today));
