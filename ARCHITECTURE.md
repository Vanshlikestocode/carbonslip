# Architecture

Static Next.js site. No server code, no database, no accounts, no analytics.

- `src/data/cbam.json`: EU default values and benchmarks, built by `scripts/extract.py`.
- `src/lib/rules.ts`: typed lookups and constants (mark-up, CBAM factor, fuels), each with its legal source.
- `src/lib/engine.ts`: pure functions, plant in, result out. No React, no I/O.
- `src/lib/plant.ts`: the demo plant, validation of saved or imported files, paste-in parsing.
- `src/lib/pack.ts` and `xlsx.ts`: the verifier workbook, zipped in the browser, formulas live.
- `src/app`: `/` (pitch and the check) and `/method` (rules, accuracy, limits).

Trust boundary: localStorage, imported JSON and pasted rows all pass through `parsePlant` / `parseRows`.
Text cells starting with `= + - @` are written as inline strings, never formulas.

Decisions
- One year setting for both production and import (2026 to 2028). Split years are rare for small plants, and are flagged.
- Same CN code in two product families is an error: the law makes the CN code one process.
- A mill's number counts only with its emissions *and* its free allocation; otherwise the default is used and flagged.
