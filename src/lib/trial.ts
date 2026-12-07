import { run, type Plant, type Verdict } from "./engine";
import { DEMO, emptyPlant } from "./plant";

/** The one-product example the opening scene plays with. Same engine as the full check. */
export const PARTS = {
  bolt: { cn: "73181588", name: "Hex bolt" },
  nut: { cn: "73181692", name: "Nut" },
  screw: { cn: "73181100", name: "Coach screw" },
  forging: { cn: "73261990", name: "Forging" },
} as const;
export type Part = keyof typeof PARTS;
export type Trial = { part: Part; alloy: boolean; scrap: number }; // scrap: % of the steel used

const MADE = 1000;
export const TRIAL_EU = 500;
// Furnace gas per tonne made, from the demo plant's bolt line.
const GAS = DEMO.fuels[0].qty / DEMO.families[0].goods.reduce((a, g) => a + g.made, 0);

export function trialPlant({ part, alloy, scrap }: Trial): Plant {
  const p = emptyPlant();
  const steel = alloy ? "72279095" : part === "forging" ? "72149979" : "72139149";
  return {
    ...p, demo: true, verifyInr: DEMO.verifyInr,
    families: [{ ...p.families[0], goods: [{ cn: PARTS[part].cn, made: MADE, eu: TRIAL_EU }],
      steel: [{ cn: steel, origin: "India", tonnes: MADE / (1 - scrap / 100), source: "default", see: null, sefa: null, supplier: "" }] }],
    fuels: [{ ...DEMO.fuels[0], qty: GAS * MADE, family: "all" }],
  };
}

export function tryOut(x: Trial) {
  const p = trialPlant(x);
  const r = run(p);
  const g = r.goods[0];
  return { guess: g.defNet * p.price, real: g.actNet * p.price, gap: g.savingEur, year: g.euSaving, cost: r.costNet, own: r.families[0].ownShare, verdict: r.verdict };
}

/** Which part stands for a CN code, and the colour the page turns for an answer. */
export const partOf = (cn: string): Part => (cn.startsWith("7326") ? "forging" : cn.startsWith("731816") ? "nut" : /^7318(11|12|13)/.test(cn) ? "screw" : "bolt");
export const FIELD: Record<Verdict, string> = { pays: "#05697a", close: "#33206b", no: "#a8481a", incomplete: "#4b1645" };

/** A blank plant that keeps the part and steel the visitor was playing with. */
export function startFrom(x: Trial): Plant {
  const f = trialPlant(x).families[0];
  return { ...emptyPlant(), families: [{ ...f, goods: [{ ...f.goods[0], made: 0, eu: 0 }], steel: [{ ...f.steel[0], tonnes: 0 }] }] };
}
