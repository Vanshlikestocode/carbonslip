import { expect, test } from "vitest";
import { breakEven, calculate, run, verdictAt } from "../src/lib/engine";
import { DEMO } from "../src/lib/plant";
import { PARTS, partOf, startFrom, trialPlant, tryOut, type Part } from "../src/lib/trial";

const parts = Object.keys(PARTS) as Part[];

test("every part maps back to itself", () => { for (const p of parts) expect(partOf(PARTS[p].cn)).toBe(p); });

test("more scrap and alloy steel both make proving it worth less", () => {
  for (const part of parts) {
    expect(tryOut({ part, alloy: false, scrap: 30 }).gap).toBeLessThan(tryOut({ part, alloy: false, scrap: 5 }).gap);
    expect(tryOut({ part, alloy: true, scrap: 5 }).gap).toBeLessThan(tryOut({ part, alloy: false, scrap: 5 }).gap);
  }
});

test("the gap is the guess less the real number", () => {
  const r = tryOut({ part: "bolt", alloy: false, scrap: 8 });
  expect(r.gap).toBeCloseTo(r.guess - r.real, 6);
});

test("starting from the example keeps the part and steel, and none of its figures", () => {
  const p = startFrom({ part: "nut", alloy: true, scrap: 8 });
  expect(p.demo).toBe(false);
  expect(p.families[0].goods).toEqual([{ cn: PARTS.nut.cn, made: 0, eu: 0 }]);
  expect(p.families[0].steel[0]).toMatchObject({ cn: trialPlant({ part: "nut", alloy: true, scrap: 8 }).families[0].steel[0].cn, tonnes: 0 });
  expect(p.fuels.every((f) => f.qty === 0)).toBe(true);
});

test("at the break-even tonnage, the engine's saving equals the bill", () => {
  const r = run(DEMO), k = breakEven(r.saving, r.costNet, r.euTonnes) / r.euTonnes;
  const scaled = calculate({ ...DEMO, families: DEMO.families.map((f) => ({ ...f, goods: f.goods.map((g) => ({ ...g, eu: g.eu * k })) })) });
  expect(scaled.saving).toBeCloseTo(r.costNet, 4);
  expect(breakEven(0, 100, 5)).toBe(Infinity);
});

test("the what-if agrees with the engine at today's tonnage", () => {
  const r = run(DEMO);
  expect(verdictAt(r, 1)).toBe(r.verdict);
  expect(verdictAt(r, 0)).toBe("no");
});
