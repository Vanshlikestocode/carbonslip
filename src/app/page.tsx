import Check from "./Check";
import Hero from "./Hero";

export default function Home() {
  return (
    <>
      <Hero />
      <Check />
      <section className="price" id="price" aria-labelledby="price-h">
        <div>
          <h2 id="price-h">Price</h2>
          <p>No payment is taken today. Everything on this page is open while we test it with exporters.</p>
        </div>
        <dl>
          <div><dt>The check</dt><dd><b>Free</b><span>Default against actual, for each product you ship</span></dd></div>
          <div><dt>The verifier pack</dt><dd><b>₹14,999</b><span>Planned price per plant per year</span></dd></div>
        </dl>
      </section>
      <section className="subsidy" aria-labelledby="sub-h">
        <h2 id="sub-h">The government may pay most of the verifier&apos;s bill</h2>
        <p>Since 17 November 2026, India&apos;s TRACE scheme covers &ldquo;CBAM Compliance, Audit and Verification&rdquo; for metals: up to 95% for micro and small firms and 80% for medium ones. You pay first. Half comes back after certification, half after the exports. File your intent to claim before you start.</p>
        <p>It can&apos;t rescue a number that&apos;s worse than the EU default, so check first. <a href="https://apeda.gov.in/sites/default/files/dgft_trade_notice/Trade_Notice_37_2026_27.pdf">Read the DGFT notice (entry 595)</a></p>
      </section>
    </>
  );
}
