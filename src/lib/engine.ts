import {
  benchmarkA, benchmarkB, benchmarkMax, CBAM_FACTOR, CSCF, defaultValue, describe as defText, EU_ORIGIN, fuelById, spaced, tjPerUnit,
  type Unit, type Use, type Year,
} from "./rules";

export type Good = { cn: string; made: number; eu: number };
export type SteelLot = {
  cn: string; origin: string; tonnes: number;
  /** "verified" counts only with both figures from an accredited report. */
  source: "default" | "verified"; see: number | null; sefa: number | null; supplier: string;
};
export type Family = { id: string; name: string; goods: Good[]; steel: SteelLot[] };
export type FuelRow = {
  fuel: string; qty: number; unit: Unit; use: Use; family: string; // family id, or "all"
  ncv: number | null; ef: number | null;
};
export type Plant = {
  name: string; demo: boolean; year: Year; families: Family[]; fuels: FuelRow[];
  price: number; inrPerEur: number; verifyInr: number; subsidyPct: number;
  evidence: Record<string, boolean>;
};

export type FuelCalc = { row: FuelRow; ncv: number; ef: number; tj: number; tco2: number; counted: number };
export type LotCalc = { lot: SteelLot; m: number; see: number; sefa: number; base: number; table: string; usedDefault: boolean; route: string };
export type GoodCalc = {
  good: Good; family: string;
  defBase: number; defSee: number; defSefa: number; defNet: number;
  actSee: number; actSefa: number; actNet: number;
  bmA: number; bmB: number;
  saving: number; // t CO2e per tonne, default minus actual
  savingEur: number; // per tonne
  euSaving: number; // on the tonnes sent to the EU; negative means actual costs more
};
export type FamilyCalc = {
  family: Family; made: number; steelTonnes: number; m: number;
  ownEmissions: number; own: number; bought: number; see: number; ownShare: number;
  lots: LotCalc[]; goods: GoodCalc[]; defaultShare: number;
};
export type Note = { level: "stop" | "check"; text: string };
export type Verdict = "pays" | "close" | "no" | "incomplete";
export type Result = {
  fuels: FuelCalc[]; families: FamilyCalc[]; goods: GoodCalc[];
  totalEmissions: number; euTonnes: number;
  defaultCost: number; bestCost: number; saving: number; savingLow: number; savingHigh: number;
  costGross: number; costNet: number; verdict: Verdict; notes: Note[];
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);

export function fuelCalc(row: FuelRow): FuelCalc {
  const f = fuelById(row.fuel);
  const ncv = row.ncv ?? f.ncv;
  const ef = row.ef ?? f.ef;
  const tj = row.qty * tjPerUnit(f, row.unit, ncv);
  const tco2 = tj * ef; // oxidation factor 1
  return { row, ncv, ef, tj, tco2, counted: row.use === "process" ? tco2 : 0 };
}

const TRACE_CAP_INR = 5_000_000; // a firm, a year (DGFT Trade Notice 09/2026-27)
const isVerified = (l: SteelLot) => l.source === "verified" && l.see !== null && l.sefa !== null;

export function calculate(p: Plant, scale = { fuel: 1, steel: 1, price: 1 }): Omit<Result, "savingLow" | "savingHigh" | "verdict" | "notes"> {
  const fuels = p.fuels.map(fuelCalc);
  const k = CBAM_FACTOR[p.year] * CSCF;
  const price = p.price * scale.price;
  const madeIn = (f: Family) => sum(f.goods.map((g) => g.made));
  const allMade = sum(p.families.map(madeIn));

  const families = p.families.map((family): FamilyCalc => {
    const made = madeIn(family);
    // Fuel not metered per product is shared by tonnes made (2547, Annex III A.2).
    const ownEmissions = scale.fuel * sum(fuels.map((c) =>
      c.row.family === family.id ? c.counted : c.row.family === "all" ? c.counted * ratio(made, allMade) : 0));
    const own = ratio(ownEmissions, made);
    const lots = family.steel.map((lot): LotCalc => {
      const d = defaultValue(lot.cn, lot.origin, p.year);
      const eu = lot.origin === EU_ORIGIN;
      const verified = isVerified(lot) && !eu;
      return {
        lot, m: ratio(lot.tonnes * scale.steel, made), base: d.base, table: d.table, route: d.route,
        usedDefault: !verified && !eu,
        see: verified ? lot.see! : d.value,
        sefa: verified ? lot.sefa! : eu ? 0 : k * benchmarkB(lot.cn, d.route, p.year),
      };
    });
    const bought = sum(lots.map((l) => l.m * l.see));
    const boughtDefault = sum(lots.filter((l) => l.usedDefault).map((l) => l.m * l.see));
    const boughtSefa = sum(lots.map((l) => l.m * l.sefa));
    const see = own + bought;
    const steelTonnes = sum(family.steel.map((l) => l.tonnes));
    const goods = family.goods.map((good): GoodCalc => {
      const d = defaultValue(good.cn, "India", p.year);
      const bmA = benchmarkA(good.cn);
      const bmB = benchmarkB(good.cn, d.route, p.year);
      const defSefa = k * bmB;
      const actSefa = k * bmA + boughtSefa;
      const defNet = Math.max(0, d.value - defSefa);
      const actNet = Math.max(0, see - actSefa);
      const saving = defNet - actNet;
      return {
        good, family: family.name, defBase: d.base, defSee: d.value, defSefa, defNet, actSee: see, actSefa, actNet,
        bmA, bmB, saving, savingEur: saving * price, euSaving: saving * price * good.eu,
      };
    });
    return {
      family, made, steelTonnes, m: ratio(steelTonnes, made), ownEmissions, own, bought, see,
      ownShare: ratio(own, see), lots, goods, defaultShare: ratio(boughtDefault, see),
    };
  });

  const goods = families.flatMap((f) => f.goods);
  const defaultCost = sum(goods.map((g) => g.defNet * price * g.good.eu));
  // The buyer may use defaults for one product and actual values for another, so only gains count.
  const saving = sum(goods.map((g) => Math.max(0, g.euSaving)));
  const costGross = ratio(p.verifyInr, p.inrPerEur);
  return {
    fuels, families, goods, totalEmissions: sum(fuels.map((f) => f.counted)), euTonnes: sum(goods.map((g) => g.good.eu)),
    defaultCost, bestCost: defaultCost - saving, saving, costGross, costNet: costGross - ratio(Math.min((p.verifyInr * p.subsidyPct) / 100, TRACE_CAP_INR), p.inrPerEur),
  };
}

/** What has to be fixed or checked. "stop" means no verdict can be given. */
export function notesFor(p: Plant): Note[] {
  const out: Note[] = [];
  const stop = (text: string) => out.push({ level: "stop", text });
  const check = (text: string) => out.push({ level: "check", text });
  const seen = new Map<string, string>();
  if (!p.families.some((f) => f.goods.some((g) => g.eu > 0))) stop("Enter the tonnes you send to the EU.");
  for (const f of p.families) {
    const made = sum(f.goods.map((g) => g.made));
    const steel = sum(f.steel.map((l) => l.tonnes));
    if (!made) stop(`${f.name}: enter the tonnes made.`);
    if (!steel && f.goods.some((g) => g.eu > 0)) stop(`${f.name}: enter the steel used. It carries most of the emissions.`);
    if (made && steel && steel < made) stop(`${f.name}: ${made} t made from ${steel} t of steel isn't possible. Check both, and count steel used, not only bought.`);
    if (made && steel >= made && steel < made * 1.03) check(`${f.name}: almost no scrap. Enter the steel you used, not the weight of the finished goods.`);
    if (f.goods.length > 1) {
      const used = f.steel.filter((l) => l.tonnes > 0).map((l) => l.cn);
      const kinds = new Set(used.map((cn) => (/^72(18|19|20|21|22|23)/.test(cn) ? "stainless" : /^72(24|25|26|27|28|29)/.test(cn) ? "alloy" : "plain")));
      if (kinds.size > 1) stop(`${f.name}: plain, alloy and stainless steel are mixed across several products. Give each product its own family, with the steel it's made from.`);
      else if (new Set(used.map((cn) => cn.slice(0, 4))).size > 1) check(`${f.name}: more than one steel for several products. That's right only if each product uses them in the same proportions. Otherwise split the family.`);
    }
    if (made && steel > made * 1.6) check(`${f.name}: ${(steel / made).toFixed(2)} t of steel per tonne made is high. Every extra kilo of scrap counts against you.`);
    for (const g of f.goods) {
      if (g.eu > g.made) stop(`CN ${spaced(g.cn)}: EU tonnes are more than tonnes made.`);
      const other = seen.get(g.cn);
      if (other !== undefined) stop(`CN ${spaced(g.cn)} appears twice${other === f.id ? "" : " in different families"}. EU rules treat one CN code as one process, so put it, and all its steel, in one family.`);
      seen.set(g.cn, f.id);
    }
    for (const l of f.steel) {
      if (l.source === "verified" && !isVerified(l)) check(`${f.name}: a mill's number needs both its emissions and its free allocation from the report. Until then the EU default is used.`);
      if (l.source === "verified" && isVerified(l)) check(`${f.name}: the mill's figures count only if an EU-accredited verifier issued the report, for the year the steel was made.`);
      if (isVerified(l) && l.origin !== EU_ORIGIN && l.tonnes > 0 && !(l.see! > 0)) stop(`${f.name}: a mill's emissions can't be zero. Copy them from its report.`);
      if (isVerified(l) && l.origin !== EU_ORIGIN && l.tonnes > 0 && l.sefa! > 1.5 * benchmarkMax(l.cn)) stop(`${f.name}: the mill's free allocation, ${l.sefa}, is too high to be right. Check it against the report.`);
      if (/^72(24|27|28|29)/.test(l.cn)) check(`${f.name}: CN ${spaced(l.cn)} is alloy steel, with a much higher default. Boron steel (such as 10B21) counts as alloy. Check the code on the mill certificate.`);
      if (l.origin === "Unknown" && l.tonnes) check(`${f.name}: steel of unknown origin gets the world's highest default. Find out where it was made.`);
    }
    const pre = (s: string) => /^72(18|21|22|23)/.test(s);
    const stainlessGood = f.goods.some((g) => /stainless/i.test(defText(g.cn)) && !/other than stainless/i.test(defText(g.cn)));
    if (f.steel.length && stainlessGood !== f.steel.some((l) => pre(l.cn))) check(`${f.name}: the products and the steel don't agree on stainless. Check the CN codes.`);
  }
  for (const r of p.fuels) {
    const f = fuelById(r.fuel);
    if (r.qty > 0 && !(r.ncv ?? f.ncv) && r.use === "process") stop("Other fuel: enter its heat value and emission factor.");
    if (r.qty > 0 && r.ef === null && !f.ef && r.use === "process") stop("Other fuel: enter its heat value and emission factor.");
    if (r.family !== "all" && !p.families.some((x) => x.id === r.family)) stop("A fuel row points to a product family that no longer exists.");
    if (r.qty > 0 && r.fuel === "wood" && r.use === "process") check(f.note!);
    if (r.qty > 0 && /coal/.test(r.fuel) && r.ncv === null) check("Coal uses the standard EU factor. India's own factor takes precedence, and the verifier may ask for it.");
    if (r.qty > 0 && r.unit === "litre") check(`${f.name}: litres are turned into tonnes with an assumed density of ${f.density} kg/l. Use the supplier's figure if you have it, by entering tonnes.`);
  }
  if (!p.fuels.some((r) => r.use === "process" && r.qty > 0)) check("No furnace fuel entered. That's right only if all your heating is electric.");
  if (!(p.price > 0)) stop("Enter a certificate price.");
  if (!(p.verifyInr > 0)) stop("Enter what verification would cost you.");
  if (!(p.inrPerEur > 0)) stop("Enter an exchange rate.");
  return out.filter((n, i) => out.findIndex((x) => x.text === n.text) === i);
}


// Bad case and good case for records that are a little off and a price that moves.
export const BAD = { fuel: 1.2, steel: 1.03, price: 0.8 };
export const GOOD = { fuel: 0.8, steel: 0.97, price: 1.2 };

export function run(p: Plant): Result {
  const base = calculate(p);
  const savingLow = calculate(p, BAD).saving;
  const savingHigh = calculate(p, GOOD).saving;
  const notes = notesFor(p);
  const verdict: Verdict = notes.some((n) => n.level === "stop") ? "incomplete"
    : savingLow > base.costNet ? "pays"
    : savingHigh <= base.costNet ? "no" : "close";
  return { ...base, savingLow, savingHigh, notes, verdict };
}

/** The tonnes a year at which the saving covers the bill. */
export const breakEven = (saving: number, cost: number, tonnes: number) => (saving > 0 ? (cost / saving) * tonnes : Infinity);
/** The answer if the plant sent `k` times as much to the EU. */
export const verdictAt = (r: Result, k: number): Verdict => (r.verdict === "incomplete" ? "incomplete" : r.savingLow * k > r.costNet ? "pays" : r.savingHigh * k <= r.costNet ? "no" : "close");

/** The whole plant re-run as if every bought tonne came with a mill's verified figures. */
export function withMill(p: Plant, see: number, sefa: (cn: string) => number): Plant {
  return { ...p, families: p.families.map((f) => ({ ...f, steel: f.steel.map((l) => ({ ...l, source: "verified" as const, see, sefa: sefa(l.cn) })) })) };
}

/** Steelmaking routes for the what-if. A mill's allocation is estimated from the EU benchmark for its route. */
export const ROUTES = { "CF": "Blast furnace", "DG": "Sponge iron + electric furnace", "EH": "Scrap + electric furnace" } as const;
export const millSaving = (p: Plant, see: number, route: string) =>
  calculate(withMill(p, see, (cn) => CBAM_FACTOR[p.year] * CSCF * benchmarkB(cn, route, p.year))).saving;
