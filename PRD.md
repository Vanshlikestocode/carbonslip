# Carbonslip: PRD

**Pitch:** know if verification pays before you hire a verifier.

**User.** The owner or export manager of a small Indian fastener or forging plant whose EU buyer keeps asking for "CBAM data". They know tonnes, steel grades and fuel bills, not equations 59 to 63.

**Jobs**
1. Tell me whether my real numbers beat the EU default, per CN code, and what that is worth to my buyer.
2. Tell me what to ask my steel mill for, and whether it matters.
3. Give me a file a verifier can start from.

## v1
- Routes: fasteners (CN 7318) and forged articles (7326 11, 7326 19, 7326 90 92, 7326 90 94) made from bought-in steel.
- Enter or paste fuel, output and steel; default versus actual per CN code; cost gap; how much is the plant's own doing; mill what-if.
- Verifier pack as an Excel file with live formulas, evidence checklist and gaps. Always marked "not verified, not declarable".
- Labelled demo plant. Data stays in the browser.
- Not in v1: aluminium, stainless melting, tube, sheet goods, reading invoices from PDFs, Hindi, accounts, payment, the registry's own upload format.

## What the research found (2026-12-07)
With default-value steel, the plant's fuel is a few percent of the number, so the outcome turns on **which CN code** is shipped, **which steel** goes in and how much is scrapped. India's default for bolts (5.72) is far above that for wire rod (4.27), so verified data can pay even if the mill gives nothing. For coach screws and most forgings (4.27, 4.91) it usually does not. Alloy and boron rod (7227, default 7.30) usually makes "actual" worse. Telling an exporter not to spend the money is as valuable as telling them to.

## Payer and price
Check: free. Pack and yearly re-check: **Rs 14,999 per plant per year**, shown but not charged in v1. Export councils and verifiers: bulk, planned.

## Edge over named rivals
| Rival | What they do | Our edge |
|---|---|---|
| CleanCarbon.ai / SEPC Carbon Cell | Consultant-led, no public price | Self-serve in minutes, public price, says "don't" when it doesn't pay |
| GreenSutra calculator | Free; defaults or a typed intensity | Computes from fuel, steel and yield, and the free allocation on the actual route |
| TSC, Envint, Cero | Platforms, no public price | Same, plus every factor traceable to a legal source |
| A consultant paid through TRACE | See below | Independent: no fee depends on the answer |

## Risk: the government makes consultants free
This has largely happened. Since 17 November 2026, TRACE lists "CBAM Compliance, Audit and Verification" (metals): up to 95% for micro and small firms, capped at Rs 50 lakh a year.
- **Why it hurts:** a consultant billing Rs 5 lakh may cost a micro firm Rs 25,000 net.
- **Why it may not kill us:** the firm pays first, half comes back only after the exports, an intent-to-claim must be filed first, and no subsidy makes a worse-than-default number useful. The free check is the step before applying.
- **Response:** the subsidy is an input in the app; verifiers and councils become a channel; ask DGFT whether software counts as "compliance" (unknown).
- **Trigger:** if councils offer free calculation to all members, drop the price and sell to verifiers and councils only.

Other risks: defaults are due for revision by December 2027; buyers under 50 t a year are exempt; a wrong CN code gives a wrong answer.

## Metrics
Checks finished (entered own data, saw a verdict); packs downloaded; share told "doesn't pay". **Month-6 kill line: fewer than 25 paying plants.**
