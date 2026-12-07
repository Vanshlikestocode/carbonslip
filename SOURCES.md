# Sources and checks

Read 2026-12-07. EUR-Lex refuses scripted downloads, so its pages were read in a browser.

| Rule | Source | What it says |
|---|---|---|
| Direct emissions only | [Reg. 2023/956](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02023R0956-20251020) Art. 7(1), Annex II | "For goods listed in Annex II only direct emissions shall be calculated". Annex II covers 7318 and 7326. |
| Verification | same, Art. 8(1) | Actual values must be verified by an accredited verifier. |
| System boundary | [Reg. 2025/2547](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202502547) Annex I, 3.16.2 | Fuel and flue-gas CO2 from re-heating, forging, annealing, galvanizing, wire drawing and pickling. Excludes "plating, cutting, welding and finishing". |
| One process per CN code | same, Art. 4(2) and 4(6); Annex II A.4 | The CN code is the functional unit. Goods differing only in size or shape, from the same steel in the same proportions, form one process; emissions are shared by tonnes (Annex III A.2). |
| Embedded emissions | same, Annex III B, eq. 59-63 | Own emissions per tonne + sum of (tonnes of steel per tonne of product x emissions of that steel). Scrap earns no credit. |
| Bought-in steel | same, Annex II A.1(4)-(5) | Supplier data counts "only if" from an accredited verification report for the right period. Otherwise the default "shall be used". EU-origin steel counts as zero. |
| Fuel factors | same, Annex II G, Table 1 | IPCC 2006 values. National values take precedence where they exist (B.5.2). |
| Generators, vehicles | Annex III eq. 55; Commission Guidance 3, section 4 | Emissions of electricity made on site are subtracted; vehicles are outside the boundary. |
| Reporting year | same, Art. 7 | Goods imported in 2026 use 2026. |
| Default values | [Reg. 2025/2621](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202502621), annexes replaced by [2026/1740](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202601740) from 1 Jan 2026 | Mark-up "10 % for the year 2026, 20 % for the year 2027 and 30 % for the year 2028 and onwards", for final goods and for bought-in steel. Due for review by December 2027. |
| Free allocation | [Reg. 2025/2620](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202502620) | CBAM factor x CSCF x benchmark. Column B for defaults; column A plus the steel's own allocation for actual values. |
| CBAM factor | Guidance 4, Table 2-1 | 97.5% (2026), 95% (2027), 90% (2028). |
| CSCF | [Decision 2026/1862](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202601862) Art. 1 | 100% for 2026 to 2030. |
| Certificate price | [Commission page](https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/price-cbam-certificates_en) | Q1 75.36, Q2 75.28, Q3 82.32 EUR. Q4 due 4 Jan 2027; weekly from 2027. |
| Exchange rate | ECB reference rate, 2026-12-04 | 1 EUR = 100.4270 INR. Editable in the app. |
| Indian subsidy | DGFT [Trade Notice 37/2026-27](https://apeda.gov.in/sites/default/files/dgft_trade_notice/Trade_Notice_37_2026_27.pdf) (17 Nov 2026), entry 595; [09/2026-27](https://apeda.gov.in/sites/default/files/dgft_trade_notice/Trade%20Notice_09_2026_27.pdf) | "CBAM Compliance, Audit and Verification", Metals & Refractories. Up to 95% (micro, small) or 80% (medium), max Rs 50 lakh a year. Half is paid after certification, half after the exports. Needs an intent-to-claim first. |
| Verification cost | [Free Press Journal](https://www.freepressjournal.in/business/govt-may-reimburse-cbam-certification-costs-for-small-steel-exporters-under-export-scheme) | Reported as about Rs 10 lakh per company. **Press figure, not a quote**; read in search results only. |
| Reuse | [Commission legal notice](https://commission.europa.eu/legal-notice_en) | CC BY 4.0 unless stated otherwise. The IEA grid factors are restricted, and are not used. |

## Checks on the data
- `src/data/cbam.json` is built by `scripts/extract.py` from the Commission's Excel files, which are "for informational purposes only".
- Every default value in it (34 origin tables, 2,163 values with their route tags) was hashed and compared with the Official Journal text of 2026/1740: all 34 identical.
- Every benchmark (175 CN codes) was compared with the Official Journal text of 2025/2620: values and route letters identical. The year tags (1)/(2) were not part of that hash.
- The engine reproduces Commission Guidance 5d, Example 3 (screws and nuts from bought rod), in `tests/engine.test.ts`.
