const num = (n: number, digits: number) => (n >= 1e12 ? n.toExponential(1) : n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits }));
export const eur = (n: number) => `${n < 0 ? "−" : ""}€${num(Math.abs(Math.round(n)), 0)}`;
export const inr = (n: number) => `₹${num(Math.round(n), 0)}`;
export const t = (n: number) => num(n, 2);
export const pct = (x: number) => (x > 0 && x < 0.01 ? "under 1%" : `${Math.round(x * 100)}%`);
