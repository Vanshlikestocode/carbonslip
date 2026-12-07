import { describe, expect, it } from "vitest";
import { calculate, fuelCalc, millSaving, notesFor, run, ROUTES, withMill, type Plant } from "../src/lib/engine";
import { DEMO, emptyPlant } from "../src/lib/plant";
import { benchmarkA, benchmarkB, defaultValue, EU_ORIGIN, GOODS, ORIGINS, STEELS, YEARS } from "../src/lib/rules";

const copy = (p: Plant): Plant => structuredClone(p);
const bolts = (over: Partial<Plant> = {}): Plant => ({
  ...emptyPlant(), name: "t", fuels: [],
  families: [{ id: "P1", name: "Bolts", goods: [{ cn: "73181588", made: 1000, eu: 1000 }], steel: [{ cn: "72139149", origin: "India", tonnes: 1120, source: "default", see: null, sefa: null, supplier: "" }] }],
  ...over,
});

describe("Commission Guidance 5d, Example 3: screws and nuts from purchased rods", () => {
  // Table 4-12 gives 17 000 t made from 20 000 t at 1.567, and 8 200 t from 10 000 t at 1.783; 3.5 GJ gas per tonne.
  const ex = (cn: string, steel: string, made: number, used: number, see: number, sefa: number): Plant => ({
    ...emptyPlant(), families: [{ id: "P1", name: "x", goods: [{ cn, made, eu: made }], steel: [{ cn: steel, origin: "United States", tonnes: used, source: "verified", see, sefa, supplier: "" }] }],
    fuels: [{ fuel: "gas", qty: (made * 3.5) / 48, unit: "t", use: "process", family: "all", ncv: null, ef: null }],
  });
  it("carbon steel: 1.843 from steel + 0.196 from gas = 2.039", () => {
    const f = calculate(ex("73181290", "72139149", 17000, 20000, 1.567, 1.242)).families[0];
    expect(f.m).toBeCloseTo(1.176, 3);
    expect(f.bought).toBeCloseTo(1.843, 2);
    expect(f.own).toBeCloseTo(0.196, 3);
    expect(f.see).toBeCloseTo(2.039, 2);
  });
  it("high alloy: 2.371", () => {
    const f = calculate(ex("73181210", "72210010", 8200, 10000, 1.783, 0.919)).families[0];
    expect(f.m).toBeCloseTo(1.22, 2);
    expect(f.see).toBeCloseTo(2.371, 2);
  });
  it("free allocation before the CBAM factor: 1.499 carbon, 1.159 stainless", () => {
    // The table shows no CBAM factor, so it is undone on the process part here.
    const a = calculate(ex("73181290", "72139149", 17000, 20000, 1.567, 1.242)).goods[0];
    expect(a.actSefa - 0.975 * 0.038 + 0.038).toBeCloseTo(1.499, 2);
    const b = calculate(ex("73181210", "72210010", 8200, 10000, 1.783, 0.919)).goods[0];
    expect(b.actSefa - 0.975 * 0.038 + 0.038).toBeCloseTo(1.159, 2);
  });
  it("column A and B for the two products match the table", () => {
    expect([benchmarkA("73181290"), benchmarkB("73181290", "C", 2026)]).toEqual([0.038, 1.364]);
    expect(benchmarkB("73181210", "", 2026)).toBe(1.154);
    expect(benchmarkB("73181210", "", 2028)).toBe(1.116);
  });
  it("Guidance 5d Example 2: a US crude-steel precursor default with the 2027 mark-up is 3.864", () => {
    expect(defaultValue("72189110", "United States", 2027).value).toBeCloseTo(3.864, 3);
  });
});

describe("hand-worked bolt case, 2026", () => {
  it("default: 5.72 x 1.1 - 0.975 x 1.364 = 4.9621", () => {
    expect(calculate(bolts()).goods[0].defNet).toBeCloseTo(4.9621, 4);
  });
  it("actual: 1.12 x 4.27 x 1.1 - 0.975 x (0.038 + 1.12 x 1.364) = 3.73410", () => {
    const g = calculate(bolts()).goods[0];
    expect(g.actSee).toBeCloseTo(5.26064, 5);
    expect(g.actSefa).toBeCloseTo(1.526538, 5);
    expect(g.actNet).toBeCloseTo(3.734102, 5);
    expect(g.savingEur).toBeCloseTo((4.9621 - 3.734102) * 82.32, 2);
  });
  it("the mark-up hits steel as well as goods: 2027 and 2028", () => {
    const g27 = calculate(bolts({ year: 2027 })).goods[0];
    expect(g27.actSee).toBeCloseTo(1.12 * 4.27 * 1.2, 6);
    expect(g27.defNet).toBeCloseTo(5.72 * 1.2 - 0.95 * 1.364, 6);
    expect(calculate(bolts({ year: 2028 })).goods[0].defNet).toBeCloseTo(5.72 * 1.3 - 0.9 * 1.364, 6);
  });
  it("EU steel counts as zero emissions and zero allocation, even if marked verified", () => {
    const p = bolts();
    Object.assign(p.families[0].steel[0], { origin: EU_ORIGIN, source: "verified", see: 2, sefa: 1 });
    const g = calculate(p).goods[0];
    expect(g.actSee).toBe(0);
    expect(g.actSefa).toBeCloseTo(0.975 * 0.038, 9);
    expect(g.actNet).toBe(0);
  });
  it("a mill figure without its allocation is ignored and flagged", () => {
    const p = bolts();
    Object.assign(p.families[0].steel[0], { source: "verified", see: 1 });
    expect(calculate(p).goods[0].actSee).toBeCloseTo(5.26064, 5);
    expect(notesFor(p).some((n) => /both its emissions/.test(n.text))).toBe(true);
  });
  it("a country with no value for the code falls back to Other Countries", () => {
    const v = defaultValue("72210010", "Thailand", 2026);
    expect(["Thailand", "Other Countries and Territories"]).toContain(v.table);
    expect(defaultValue("72139149", "Nowhere", 2026).table).toBe("Other Countries and Territories");
  });
});

describe("every lookup the screen can ask for exists", () => {
  it("goods and steels, all origins and years", () => {
    expect(GOODS.length).toBe(36);
    for (const y of YEARS) {
      for (const cn of GOODS) expect(benchmarkB(cn, defaultValue(cn, "India", y).route, y)).toBeGreaterThan(0);
      for (const cn of STEELS) for (const o of ORIGINS) {
        const d = defaultValue(cn, o, y);
        if (o === EU_ORIGIN) continue;
        expect(d.value, `${cn} ${o}`).toBeGreaterThan(0);
        expect(benchmarkB(cn, d.route, y), `${cn} ${o} ${y} ${d.route}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("fuel", () => {
  const row = { fuel: "gas", qty: 1000, unit: "MMBtu" as const, use: "process" as const, family: "all", ncv: null, ef: null };
  it("1000 MMBtu gross gas = 0.9496 TJ net = 53.27 t", () => expect(fuelCalc(row).tco2).toBeCloseTo(53.27, 1));
  it("SCM and MMBtu agree: 1000 MMBtu is about 28,000 SCM at 9000 kcal", () => expect(fuelCalc({ ...row, unit: "SCM", qty: 1000 * 252164 / 9000 }).tco2).toBeCloseTo(fuelCalc(row).tco2, 0));
  it("furnace oil: 1000 l x 0.96 x 40.4 x 77.4 = 3.00 t", () => expect(fuelCalc({ ...row, fuel: "fo", unit: "litre" }).tco2).toBeCloseTo(3.0019, 3));
  it("1 t equals 1000 kg", () => expect(fuelCalc({ ...row, fuel: "lpg", unit: "kg" }).tco2).toBeCloseTo(fuelCalc({ ...row, fuel: "lpg", unit: "t", qty: 1 }).tco2, 9));
  it("generators, vehicles and plating are left out", () => {
    for (const use of ["generator", "vehicle", "finishing"] as const) expect(fuelCalc({ ...row, use }).counted).toBe(0);
  });
  it("unmetered fuel is shared by tonnes made, and nothing is lost", () => {
    const p = copy(DEMO);
    p.fuels = [{ ...row, family: "all" }];
    const r = calculate(p);
    expect(r.families[0].ownEmissions + r.families[1].ownEmissions).toBeCloseTo(r.totalEmissions, 9);
    expect(r.families[0].own).toBeCloseTo(r.families[1].own, 9);
  });
});

describe("verdict", () => {
  it("demo: bolts and nuts gain, coach screws and forgings lose, and only gains count", () => {
    const r = run(DEMO);
    expect(r.goods.map((g) => Math.sign(g.saving))).toEqual([1, 1, -1, -1]);
    expect(r.saving).toBeCloseTo(r.goods[0].euSaving + r.goods[1].euSaving, 6);
    expect(r.verdict).toBe("pays");
    expect(r.savingLow).toBeLessThan(r.saving);
    expect(r.savingHigh).toBeGreaterThan(r.saving);
  });
  it("alloy rod makes actual values worse, so: no", () => {
    const p = bolts();
    p.families[0].steel[0].cn = "72279095";
    expect(run(p).verdict).toBe("no");
  });
  it("no gain means no, even when the subsidy pays nearly everything", () => {
    const p = bolts({ subsidyPct: 95 });
    p.families[0].goods[0].cn = "73181100";
    p.families[0].steel[0].tonnes = 1300;
    expect(run(p).saving).toBe(0);
    expect(run(p).verdict).toBe("no");
  });
  it("close when the answer flips inside the error band", () => {
    const p = bolts();
    p.verifyInr = run(p).saving * p.inrPerEur;
    expect(run(p).verdict).toBe("close");
  });
  it("a clean mill lowers cost, a dirty one raises it", () => {
    expect(run(withMill(bolts(), 0.8, () => 0.3)).saving).toBeGreaterThan(run(bolts()).saving);
    expect(run(withMill(bolts(), 9, () => 1)).saving).toBe(0);
  });
});

describe("mill what-if", () => {
  it("works for every steel and route, and cleaner steel never saves less", () => {
    for (const cn of STEELS) for (const route of Object.keys(ROUTES)) {
      const p = bolts();
      p.families[0].steel[0].cn = cn;
      const s = [0.5, 1, 2, 3, 4, 5].map((x) => millSaving(p, x, route));
      expect(s.every((v, i) => Number.isFinite(v) && (i === 0 || v <= s[i - 1])), `${cn} ${route}`).toBe(true);
    }
  });
});

describe("bad entries stop the verdict", () => {
  const stopped = (change: (p: Plant) => void) => { const p = copy(DEMO); change(p); return run(p).verdict; };
  it.each<[string, (p: Plant) => void]>([
    ["more goods than steel", (p) => { p.families[0].steel[0].tonnes = 100; }],
    ["more to the EU than made", (p) => { p.families[0].goods[0].eu = 9999; }],
    ["same CN code in two families", (p) => { p.families[1].goods[0].cn = "73181588"; }],
    ["same CN code twice in one", (p) => { p.families[0].goods[1].cn = "73181588"; }],
    ["no steel", (p) => { p.families[0].steel = []; }],
    ["no goods", (p) => { p.families[0].goods = []; }],
    ["nothing to the EU", (p) => { p.families.forEach((f) => f.goods.forEach((g) => { g.eu = 0; })); }],
    ["fuel for a family that is gone", (p) => { p.fuels[0].family = "P9"; }],
    ["other fuel without factors", (p) => { p.fuels[0] = { ...p.fuels[0], fuel: "other", unit: "t" }; }],
    ["zero price", (p) => { p.price = 0; }],
    ["no verification cost", (p) => { p.verifyInr = 0; }],
    ["plain and alloy steel across products", (p) => { p.families[0].steel.push({ ...p.families[0].steel[0], cn: "72279095" }); }],
    ["mill's allocation ten times too high", (p) => { Object.assign(p.families[0].steel[0], { source: "verified", see: 4.2, sefa: 13.64 }); }],
    ["mill's emissions zero", (p) => { Object.assign(p.families[0].steel[0], { source: "verified", see: 0, sefa: 0 }); }],
    ["zero exchange rate", (p) => { p.inrPerEur = 0; }],
  ])("%s", (_, change) => expect(stopped(change)).toBe("incomplete"));
  it("a family that sends nothing to the EU doesn't need its steel", () => { const p = copy(DEMO); p.families[1].goods[0].eu = 0; p.families[1].steel = []; expect(run(p).verdict).not.toBe("incomplete"); });
  it("flags goods with no scrap", () => { const p = copy(DEMO); p.families[1].steel[0].tonnes = p.families[1].goods[0].made; expect(run(p).notes.some((n) => /no scrap/.test(n.text))).toBe(true); });
  it("TRACE pays at most 50 lakh", () => { const p = copy(DEMO); p.verifyInr = 2e7; p.subsidyPct = 95; p.inrPerEur = 100; expect(run(p).costNet).toBe(150000); });
  it("an empty plant gives zeros, never NaN", () => {
    expect(JSON.stringify(run(emptyPlant()))).not.toMatch(/NaN|Infinity|null,"defNet/);
    for (const g of run(emptyPlant()).goods) for (const v of [g.actNet, g.defNet, g.saving, g.euSaving]) expect(Number.isFinite(v)).toBe(true);
  });
});
