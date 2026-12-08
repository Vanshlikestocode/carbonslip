# Carbonslip

**[Try it live](https://carbonslip.vercel.app)**: no sign-up needed.

[![Carbonslip home page](docs/images/home.jpg)](https://carbonslip.vercel.app)

![Carbonslip in use](docs/images/in-use.jpg)

Should you pay a CBAM verifier? Carbonslip tells a small Indian fastener or forging exporter whether their real emissions beat the EU's default values, and what the gap is worth to their EU buyer. It's an estimate: not verified, and not for a CBAM declaration.

- Enter or paste fuel, output and bought-in steel, or use the made-up demo plant.
- See default against actual for each CN code, and how much of it is your own fuel.
- Download an Excel pack for a verifier: live formulas, sources, an evidence checklist and gaps.
- Nothing is uploaded. Your figures stay in the browser, and the site's security policy blocks sending them anywhere else.

## Covered
Fasteners (CN 7318) and forged articles (7326 11, 7326 19, 7326 90 92, 7326 90 94) made in India, imported into the EU in 2026 to 2028. Not aluminium, steelmaking or sheet goods.

## How far to trust it
It reproduces the Commission's worked example for screws and nuts (Guidance 5d, Example 3). The default values and benchmarks were compared with the Official Journal and match. No real plant's verified result has been compared with it yet. Rules and sources: [SOURCES.md](SOURCES.md).

## Run it
```sh
npm install
npm run dev
npm test
npm run build && npx playwright install chromium && npm run e2e
```

## Licence
Code: MIT. `src/data/cbam.json` contains European Union data, reused under CC BY 4.0. Not linked to or endorsed by the EU.
