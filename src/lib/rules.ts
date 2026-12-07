import data from "../data/cbam.json";

/** Figures fixed by law. Sources: SOURCES.md. */
export type Year = 2026 | 2027 | 2028;
export const YEARS: Year[] = [2026, 2027, 2028];
export const MARKUP: Record<Year, number> = { 2026: 0.1, 2027: 0.2, 2028: 0.3 };
export const CBAM_FACTOR: Record<Year, number> = { 2026: 0.975, 2027: 0.95, 2028: 0.9 };
export const CSCF = 1;
export const PRICE_EUR = 82.32; // Q3 2026, Commission
export const INR_PER_EUR = 100.427; // ECB, 2026-12-04

const defaults = data.defaults as unknown as Record<string, Record<string, [number, string]>>;
const benchmarks = data.benchmarks as unknown as Record<string, { d: string; a: [number, string][]; b: [number, string][] }>;

export const EU_ORIGIN = "EU, Norway, Iceland, Switzerland or Liechtenstein";
const OTHER = "Other Countries and Territories";
const UNKNOWN = "Unknown";
const listed = Object.keys(defaults).filter((k) => k !== OTHER && k !== UNKNOWN && k !== "India");
export const ORIGINS = ["India", ...listed, EU_ORIGIN, OTHER, UNKNOWN];

export const isGood = (cn: string) => /^73(18|26)/.test(cn) && cn in benchmarks;
export const GOODS = Object.keys(benchmarks).filter(isGood);
export const STEELS = Object.keys(benchmarks).filter((cn) => !isGood(cn));
export const describe = (cn: string) => benchmarks[cn]?.d ?? "Unknown code";
export const spaced = (cn: string) => cn.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1 $2 $3");

function prefixLookup(table: Record<string, [number, string]> | undefined, cn: string) {
  for (let n = 8; n >= 4; n--) {
    const hit = table?.[cn.slice(0, n)];
    if (hit) return hit;
  }
}

/** Default value before and after mark-up, t CO2e/t, with the route that picks its benchmark. */
export function defaultValue(cn: string, origin: string, year: Year) {
  if (origin === EU_ORIGIN) return { base: 0, value: 0, route: "", table: origin };
  const own = prefixLookup(defaults[origin], cn);
  const hit = own ?? prefixLookup(defaults[OTHER], cn);
  if (!hit) throw new Error(`No default value for CN ${cn}`);
  return { base: hit[0], value: hit[0] * (1 + MARKUP[year]), route: hit[1], table: own ? origin : OTHER };
}

/** Column A: this production step alone. */
export function benchmarkA(cn: string) {
  return Math.max(...benchmarks[cn].a.map(([v]) => v));
}

/** Column B: the whole chain, for the route named with the default value. Highest if several fit (2620, Annex 5.1). */
export function benchmarkB(cn: string, route: string, year: Year) {
  const period = year <= 2027 ? "1" : "2";
  const fits = benchmarks[cn].b.filter(([, tag]) => {
    const letters = tag.replace(/\d/g, "");
    const digit = tag.replace(/\D/g, "");
    return (!letters || route.includes(letters)) && (!digit || digit === period);
  });
  if (!fits.length) throw new Error(`No benchmark for CN ${cn}, route ${route || "none"}`);
  return Math.max(...fits.map(([v]) => v));
}

/** The largest whole-chain benchmark for any route: a ceiling to sanity-check a mill's allocation. */
export const benchmarkMax = (cn: string) => Math.max(...benchmarks[cn].b.map(([v]) => v));

export type Unit = "t" | "kg" | "litre" | "MMBtu" | "SCM";
export type Fuel = {
  id: string;
  name: string;
  ncv: number; // GJ per tonne
  ef: number; // t CO2 per TJ
  units: Unit[];
  density?: number; // kg per litre; assumption, not law
  note?: string;
};
// Reg. 2025/2547 Annex II, G, Tables 1 and 2.
export const FUELS: Fuel[] = [
  { id: "gas", name: "Natural gas (PNG)", ncv: 48, ef: 56.1, units: ["MMBtu", "SCM", "t"], note: "MMBtu and SCM are billed on gross heat; net heat is taken as 90% of it (IPCC 2006). SCM assumes 9,000 kcal gross." },
  { id: "lpg", name: "LPG or propane", ncv: 47.3, ef: 63.1, units: ["kg", "t"] },
  { id: "fo", name: "Furnace oil", ncv: 40.4, ef: 77.4, units: ["litre", "t", "kg"], density: 0.96 },
  { id: "diesel", name: "Diesel (HSD) or LDO", ncv: 43, ef: 74.1, units: ["litre", "t", "kg"], density: 0.84 },
  { id: "coal", name: "Steam coal (bituminous)", ncv: 25.8, ef: 94.6, units: ["t", "kg"], note: "India publishes its own coal factors, and those take precedence. Put them in if your verifier asks." },
  { id: "subcoal", name: "Sub-bituminous coal", ncv: 18.9, ef: 96.1, units: ["t", "kg"], note: "India publishes its own coal factors, and those take precedence." },
  { id: "lignite", name: "Lignite", ncv: 11.9, ef: 101, units: ["t", "kg"] },
  { id: "petcoke", name: "Petroleum coke", ncv: 32.5, ef: 97.5, units: ["t", "kg"] },
  { id: "coke", name: "Coke", ncv: 28.2, ef: 107, units: ["t", "kg"] },
  { id: "wood", name: "Wood or briquettes", ncv: 15.6, ef: 112, units: ["t", "kg"], note: "Counts as zero only with proof it meets the EU sustainability rules. Without proof it counts in full, as here." },
  { id: "other", name: "Other fuel (your own factors)", ncv: 0, ef: 0, units: ["t", "kg"] },
];
export const fuelById = (id: string) => FUELS.find((f) => f.id === id) ?? FUELS[FUELS.length - 1];
const MMBTU_TJ = 0.00105506;
const KCAL_TJ = 4.1868e-9;
const NET_OF_GROSS = 0.9;
const SCM_KCAL = 9000;

/** Terajoules per unit of fuel, net heat. */
export function tjPerUnit(fuel: Fuel, unit: Unit, ncv: number) {
  switch (unit) {
    case "MMBtu": return MMBTU_TJ * NET_OF_GROSS;
    case "SCM": return SCM_KCAL * KCAL_TJ * NET_OF_GROSS;
    case "litre": return ((fuel.density ?? 1) / 1000) * (ncv / 1000);
    case "kg": return ncv / 1e6;
    default: return ncv / 1000;
  }
}

export const USES = {
  process: "Furnace, forge or bath heat",
  generator: "Generator (makes electricity)",
  vehicle: "Forklifts and trucks",
  finishing: "Plating, cutting, welding, finishing",
} as const;
export type Use = keyof typeof USES;
