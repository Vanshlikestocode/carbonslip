import type { Family, FuelRow, Good, Plant, SteelLot } from "./engine";
import { EU_ORIGIN, fuelById, FUELS, INR_PER_EUR, isGood, ORIGINS, PRICE_EUR, STEELS, USES, YEARS, type Unit, type Use, type Year } from "./rules";

const lot = (cn: string, tonnes: number): SteelLot => ({ cn, origin: "India", tonnes, source: "default", see: null, sefa: null, supplier: "" });
const fuel = (f: string, qty: number, unit: Unit, use: Use = "process", family = "all"): FuelRow => ({ fuel: f, qty, unit, use, family, ncv: null, ef: null });

const money = { price: PRICE_EUR, inrPerEur: INR_PER_EUR, verifyInr: 1_000_000, subsidyPct: 0 };

/** An invented plant. Every figure is made up to show how the check works. */
export const DEMO: Plant = {
  name: "Demo Fasteners (made-up plant)", demo: true, year: 2026,
  families: [
    { id: "P1", name: "Bolts and nuts", goods: [
      { cn: "73181588", made: 1400, eu: 420 }, { cn: "73181692", made: 520, eu: 150 }, { cn: "73181100", made: 180, eu: 60 },
    ], steel: [lot("72139149", 2350)] },
    { id: "P2", name: "Forged brackets", goods: [{ cn: "73261990", made: 600, eu: 180 }], steel: [lot("72149979", 760)] },
  ],
  fuels: [
    fuel("gas", 6200, "MMBtu", "process", "P1"),
    fuel("fo", 72000, "litre", "process", "P2"),
    fuel("diesel", 18000, "litre", "generator"),
    fuel("lpg", 2400, "kg", "vehicle"),
  ],
  ...money, evidence: {},
};

export const emptyPlant = (): Plant => ({
  name: "", demo: false, year: 2026,
  families: [{ id: "P1", name: "Product family 1", goods: [{ cn: "73181588", made: 0, eu: 0 }], steel: [lot("72139149", 0)] }],
  fuels: [fuel("gas", 0, "MMBtu")], ...money, evidence: {},
});

export const newFamily = (n: number): Family => ({ id: `P${n}`, name: `Product family ${n}`, goods: [{ cn: "73261990", made: 0, eu: 0 }], steel: [lot("72149979", 0)] });

/* ---- reading saved files ---- */
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" && !Array.isArray(x) ? (x as Obj) : {});
const arr = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []);
const str = (x: unknown, d = "", max = 120) => (typeof x === "string" ? x.slice(0, max) : d);
const MAX = 1e9;
const pos = (x: unknown, d = 0) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.min(x, MAX) : d);
const opt = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= MAX ? x : null);
const oneOf = <T,>(x: unknown, list: readonly T[], d: T) => (list.includes(x as T) ? (x as T) : d);

/** Anything saved, imported or hand-edited passes through here. Returns null if it isn't a plant at all. */
export function parsePlant(x: unknown): Plant | null {
  const p = obj(x);
  if (!Array.isArray(p.families) || !Array.isArray(p.fuels)) return null;
  const families = arr(p.families, 20).map((raw, i): Family => {
    const f = obj(raw);
    const goods = arr(f.goods, 100).map(obj).filter((g) => isGood(str(g.cn)))
      .map((g): Good => ({ cn: str(g.cn), made: pos(g.made), eu: pos(g.eu) }));
    const steel = arr(f.steel, 100).map(obj).filter((l) => STEELS.includes(str(l.cn))).map((l): SteelLot => ({
      cn: str(l.cn), origin: oneOf(l.origin, ORIGINS, "Unknown"), tonnes: pos(l.tonnes),
      source: oneOf(l.source, ["default", "verified"] as const, "default"), see: opt(l.see), sefa: opt(l.sefa), supplier: str(l.supplier),
    }));
    return { id: str(f.id, `P${i + 1}`, 8), name: str(f.name, `Product family ${i + 1}`, 60), goods, steel };
  });
  if (!families.length || new Set(families.map((f) => f.id)).size !== families.length) return null;
  const ids = ["all", ...families.map((f) => f.id)];
  const fuels = arr(p.fuels, 200).map(obj).map((r): FuelRow => {
    const id = oneOf(r.fuel, FUELS.map((f) => f.id), "other");
    return {
      fuel: id, qty: pos(r.qty), unit: oneOf(r.unit, fuelById(id).units, fuelById(id).units[0]),
      use: oneOf(r.use, Object.keys(USES) as Use[], "process"), family: oneOf(r.family, ids, "all"), ncv: opt(r.ncv), ef: opt(r.ef),
    };
  });
  const ev = obj(p.evidence);
  return {
    name: str(p.name), demo: p.demo === true, year: oneOf(p.year, YEARS, 2026 as Year), families, fuels,
    price: pos(p.price, PRICE_EUR), inrPerEur: pos(p.inrPerEur, INR_PER_EUR), verifyInr: pos(p.verifyInr), subsidyPct: Math.min(pos(p.subsidyPct), 95),
    evidence: Object.fromEntries(EVIDENCE.map((e) => [e.id, ev[e.id] === true])),
  };
}

/** The demo, with nothing typed into it: safe to throw away. */
export const isUntouchedDemo = (p: Plant) => p.demo && JSON.stringify(parsePlant(p)) === JSON.stringify(parsePlant(DEMO));

/* ---- rows pasted from Excel or a CSV file ---- */
export function splitRows(text: string): string[][] {
  const t = text.slice(0, 200_000);
  const sep = t.includes("\t") ? "\t" : t.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((r) => r.some(Boolean));
}

/** Indian and Western thousands commas are fine; anything else that isn't a plain positive number is refused. */
export function toNumber(s: string | undefined): number | null {
  const n = (s ?? "").replace(/\s/g, "");
  if (!/^\d+(\.\d+)?$|^[1-9]\d{0,2}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(n)) return null;
  const v = Number(n.replace(/,/g, ""));
  return v <= MAX ? v : null;
}

const NOT_LISTED = /producer|bio|syn ?gas|charcoal|gas ?oil|gasoline|petrol\b|coke oven|blast/i; // would match a word below, wrongly
const FUEL_WORDS: [RegExp, string][] = [
  [/sub.?bit/i, "subcoal"], [/pet.?coke|petroleum coke/i, "petcoke"], [/lignite/i, "lignite"], [/coke/i, "coke"], [/coal/i, "coal"],
  [/lpg|propane/i, "lpg"], [/gas|png|lng/i, "gas"], [/furnace|\bfo\b|\blshs\b/i, "fo"], [/diesel|hsd|ldo/i, "diesel"], [/wood|briquet/i, "wood"],
];
const UNIT_WORDS: [RegExp, Unit, number][] = [
  [/^mmbtu$/i, "MMBtu", 1], [/^n?scm$|^sm3$/i, "SCM", 1], [/^(l|ltr|ltrs|lit|litre|litres|liter|liters)$/i, "litre", 1], [/^kl$/i, "litre", 1000],
  [/^kgs?$/i, "kg", 1], [/^(t|mt|ton|tons|tonne|tonnes)$/i, "t", 1],
];
export type Pasted<T> = { rows: T[]; skipped: string[] };

function collect<T>(text: string, read: (c: string[]) => T | null, key: (x: T) => string, add: (a: T, b: T) => void): Pasted<T> {
  const found = new Map<string, T>();
  const skipped: string[] = [];
  splitRows(text).forEach((c, i) => {
    const r = read(c);
    if (!r) { if (i > 0 || c.some((x) => toNumber(x) !== null)) skipped.push(c.join("  ").slice(0, 80)); return; }
    const k = key(r);
    const had = found.get(k);
    if (had) add(had, r); else found.set(k, r);
  });
  return { rows: [...found.values()].slice(0, 100), skipped };
}

/** fuel, quantity, unit. Monthly rows of the same fuel add up. */
export const pasteFuels = (text: string) => collect<FuelRow>(text, (c) => {
  const id = NOT_LISTED.test(c[0]) ? undefined : FUEL_WORDS.find(([re]) => re.test(c[0]))?.[1];
  const use: Use = /\bdg\b|genset|generator/i.test(c[0]) ? "generator" : /forklift|truck|vehicle/i.test(c[0]) ? "vehicle" : "process";
  const q = toNumber(c[1]);
  const u = UNIT_WORDS.find(([re]) => re.test(c[2] ?? ""));
  if (!id || q === null || !u || !fuelById(id).units.includes(u[1])) return null;
  return { ...fuel(id, q * u[2], u[1]), use };
}, (r) => r.fuel + r.unit + r.use, (a, b) => { a.qty += b.qty; });

/** CN code, tonnes made, tonnes to the EU. */
export const pasteGoods = (text: string) => collect<Good>(text, (c) => {
  const cn = (c[0] ?? "").replace(/\D/g, "");
  const made = toNumber(c[1]), eu = toNumber(c[2]);
  return isGood(cn) && made !== null && eu !== null ? { cn, made, eu } : null;
}, (g) => g.cn, (a, b) => { a.made += b.made; a.eu += b.eu; });

/** CN code, tonnes used, country. A country we can't read becomes Unknown, which is the costly choice. */
export const pasteSteel = (text: string) => collect<SteelLot>(text, (c) => {
  const cn = (c[0] ?? "").replace(/\D/g, "");
  const t = toNumber(c[1]);
  if (!STEELS.includes(cn) || t === null) return null;
  const want = (c[2] ?? "").toLowerCase();
  const origin = ORIGINS.find((o) => o.toLowerCase() === want) ?? (want === "eu" ? EU_ORIGIN : "Unknown");
  return { ...lot(cn, t), origin };
}, (l) => l.cn + l.origin, (a, b) => { a.tonnes += b.tonnes; });

/* ---- what a verifier asks for ---- */
export const EVIDENCE: { id: string; text: string; why: string }[] = [
  { id: "steel", text: "Steel invoices and mill certificates for the whole year", why: "Proves CN code, grade, tonnes and country of every lot" },
  { id: "stock", text: "Stock of steel, fuel and goods on 1 January and 31 December", why: "Steel used = opening stock + bought - closing stock" },
  { id: "output", text: "Production records by CN code", why: "All sales, not only EU. Rejects and scrap don't count as output" },
  { id: "scrap", text: "Scrap sale challans or weighbridge slips", why: "Checks that steel in = goods out + scrap" },
  { id: "fuel", text: "Fuel invoices and meter readings", why: "One for each fuel and month" },
  { id: "meters", text: "Calibration certificates for weighbridge and meters", why: "The verifier tests whether readings can be trusted" },
  { id: "exports", text: "EU shipping bills by CN code", why: "Ties tonnes to your buyer's declaration" },
  { id: "mill", text: "Your mill's CBAM verification report, if it has one", why: "Without it the EU default applies to the steel" },
  { id: "plan", text: "A written monitoring plan, in English", why: "Required by Reg. 2025/2547, Art. 5(5)" },
  { id: "map", text: "A site diagram showing furnaces, meters and what is outside the boundary", why: "Shows nothing is missed or counted twice" },
  { id: "site", text: "Plant address, coordinates of the main furnace and UN/LOCODE", why: "Asked for in the emissions report" },
  { id: "alloy", text: "Alloy content (Mn, Cr, Ni) and scrap share of the steel", why: "Sector figures the emissions report must show" },
];
