import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { run } from "../src/lib/engine";
import { makePack, packSheets } from "../src/lib/pack";
import { DEMO, emptyPlant, isUntouchedDemo, parsePlant, pasteFuels, pasteGoods, pasteSteel, toNumber } from "../src/lib/plant";
import { col } from "../src/lib/xlsx";

describe("saved files", () => {
  it("round-trips", () => {
    const back = parsePlant(JSON.parse(JSON.stringify(DEMO)))!;
    expect(run(back).saving).toBe(run(DEMO).saving);
  });
  it.each([null, 1, "x", [], {}, { families: [] , fuels: [] }, { families: [{}, {}].map(() => ({ id: "P1" })), fuels: [] }])("refuses %j", (x) => expect(parsePlant(x)).toBeNull());
  it("cleans hostile values", () => {
    const p = parsePlant({ ...DEMO, year: 1999, price: -5, inrPerEur: "x", subsidyPct: 900, name: { a: 1 }, evidence: { __proto__: { x: 1 }, steel: "yes" },
      families: [{ id: "P1", name: "x".repeat(999), goods: [{ cn: "__proto__", made: 1 }, { cn: "constructor" }, { cn: "73181588", made: -1, eu: NaN }], steel: [{ cn: "72139149", origin: "<script>", tonnes: Infinity }] }],
      fuels: [{ fuel: "toString", unit: "bananas", qty: "12", use: "x", family: "P7" }] })!;
    expect(p.year).toBe(2026);
    expect(p.subsidyPct).toBe(95);
    expect(p.name).toBe("");
    expect(p.families[0].name.length).toBe(60);
    expect(p.families[0].goods).toEqual([{ cn: "73181588", made: 0, eu: 0 }]);
    expect(p.families[0].steel[0]).toMatchObject({ origin: "Unknown", tonnes: 0 });
    expect(p.fuels[0]).toMatchObject({ fuel: "other", unit: "t", qty: 0, use: "process", family: "all" });
    expect(() => run(p)).not.toThrow();
  });
});

describe("pasting", () => {
  it.each([["1,20,000.5", 120000.5], ["1 200", 1200], ["1,200", 1200], ["1,5", null], ["1.234,5", null], ["0,500", null], ["12", 12], ["", null], ["-4", null], ["1e9", null], ["abc", null], ["9".repeat(40), null], [undefined, null]])("%s", (s, n) => expect(toNumber(s)).toBe(n));
  it("adds monthly fuel bills, reads KL, skips headers and junk", () => {
    const r = pasteFuels("Fuel\tQty\tUnit\nFurnace oil\t6\tKL\nFurnace Oil\t5,500\tLtr\nPNG\t500\tMMBtu\nsteam\t5\tt\nPNG\t5\tlitre");
    expect(r.rows.map((x) => [x.fuel, x.qty, x.unit])).toEqual([["fo", 11500, "litre"], ["gas", 500, "MMBtu"]]);
    expect(r.skipped).toHaveLength(2);
  });
  it("quoted CSV numbers", () => expect(pasteGoods('7318 15 88,"1,400",420\r\n').rows).toEqual([{ cn: "73181588", made: 1400, eu: 420 }]));
  it("a steel country it can't read becomes Unknown", () => expect(pasteSteel("72139149\t10\tBharat\n72139149\t5\tindia").rows.map((l) => [l.origin, l.tonnes])).toEqual([["Unknown", 10], ["India", 5]]));
  it("tells coke from coal from petcoke", () => expect(pasteFuels("petcoke\t1\tt\ncoke\t1\tt\nsteam coal\t1\tt\nsub-bituminous coal\t1\tt").rows.map((r) => r.fuel)).toEqual(["petcoke", "coke", "coal", "subcoal"]));
  it("doesn't mistake one fuel for another", () => {
    const r = pasteFuels("Producer gas\t1\tt\nCharcoal\t1\tt\nBiogas\t1\tt\nDiesel (DG set)\t5\tKL\nDiesel\t1\tKL");
    expect(r.rows.map((x) => [x.fuel, x.use, x.qty])).toEqual([["diesel", "generator", 5000], ["diesel", "process", 1000]]);
  });
  it("knows an edited demo isn't disposable", () => { expect(isUntouchedDemo(DEMO)).toBe(true); expect(isUntouchedDemo({ ...DEMO, name: "x" })).toBe(false); });
  it("empty paste", () => expect(pasteSteel("")).toEqual({ rows: [], skipped: [] }));
});

describe("verifier pack", () => {
  it("is a zip with seven sheets, each marked not verified", () => {
    const z = unzipSync(makePack(DEMO, "7 December 2026"));
    const sheets = Object.keys(z).filter((k) => k.startsWith("xl/worksheets/"));
    expect(sheets).toHaveLength(7);
    for (const s of sheets) expect(strFromU8(z[s])).toContain("NOT VERIFIED AND NOT DECLARABLE");
  });
  it("text can't become a formula or break the XML", () => {
    const p = structuredClone(DEMO);
    p.name = '=HYPERLINK("http://x")</t>&\u0001';
    const xml = strFromU8(unzipSync(makePack(p, "x"))["xl/worksheets/sheet1.xml"]);
    expect(xml).not.toContain("</t>&");
    expect(xml).not.toContain("<f>=HYPER");
    expect(xml).not.toContain("\u0001");
  });
  it("survives an empty plant", () => expect(() => packSheets(emptyPlant(), "x")).not.toThrow());
  it("column names", () => expect([0, 25, 26, 51, 52].map(col)).toEqual(["A", "Z", "AA", "AZ", "BA"]));
});
