import type { Metadata } from "next";

export const metadata: Metadata = { title: "Method", description: "The EU rules Carbonslip follows, how it was checked and where it can be wrong." };
const A = ({ c, children }: { c: string; children: React.ReactNode }) => <a href={`https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_${c}`}>{children}</a>;

export default function Method() {
  return (
    <article className="method">
      <h1>How the answer is worked out</h1>
      <p className="lead">Your EU buyer pays for the carbon in your goods, minus an allowance. They can use the EU&apos;s default figure or your real one. Carbonslip works out both and compares.</p>

      <h2>The EU&apos;s way</h2>
      <p className="eq">default for the CN code × (1 + mark-up) − CBAM factor × benchmark</p>
      <p>The mark-up is 10% in 2026, 20% in 2027 and 30% from 2028. The CBAM factor is 97.5%, 95% and 90%. Example for a hexagon bolt in 2026: 5.72 × 1.1 − 0.975 × 1.364 = 4.96 certificates a tonne.</p>

      <h2>Your way</h2>
      <p className="eq">your fuel per tonne + steel used per tonne × the steel&apos;s emissions − CBAM factor × (your step&apos;s benchmark + steel used per tonne × the steel&apos;s benchmark)</p>
      <p>Scrap earns nothing back, so a tonne of bolts made from 1.12 tonnes of rod carries 1.12 tonnes of the rod&apos;s carbon. Unless the mill has a report from an EU-accredited verifier, the steel gets its own default, mark-up included.</p>

      <h2>What counts</h2>
      <ul>
        <li><b>In:</b> fuel for heating, forging, annealing, wire drawing, pickling and galvanizing.</li>
        <li><b>Out:</b> electricity, plating, cutting, welding, finishing, vehicles, and fuel for generators.</li>
        <li><b>Products covered:</b> fasteners (7318) and forged articles (7326 11, 7326 19, 7326 90 92, 7326 90 94), made in India.</li>
      </ul>

      <h2>The answer it gives</h2>
      <p>We rerun everything with fuel 20% higher, steel 3% higher and the certificate price 20% lower, then the other way round. &ldquo;Worth verifying&rdquo; means the saving beats the cost even in the bad case. &ldquo;Don&apos;t verify yet&rdquo; means it doesn&apos;t even in the good case. Anything else is &ldquo;too close to call&rdquo;.</p>
      <p>The saving is your buyer&apos;s. How much of it reaches you is for you to negotiate.</p>

      <h2>How it was checked</h2>
      <ul>
        <li>It gives the same result as the Commission&apos;s own worked example of screws and nuts from bought-in rod: 2.04 t for carbon steel and 2.37 t for stainless (Guidance 5d, Example 3, August 2026).</li>
        <li>All 2,163 default values and 175 sets of benchmarks were compared with the Official Journal, and the numbers matched.</li>
        <li><b>Not tested:</b> no plant&apos;s verified result has been compared with ours yet. One worked example is not proof that your figures are right.</li>
      </ul>

      <h2>Where it can be wrong</h2>
      <ul>
        <li><b>A wrong CN code</b> gives a wrong answer. Boron steel such as 10B21 counts as alloy, and its default is 71% higher than plain rod.</li>
        <li><b>Goods made in one year and imported in the next</b> can mix two years&apos; mark-ups. We use one year for both.</li>
        <li><b>Coal:</b> India&apos;s own factors take precedence over the EU table. Enter them under &ldquo;Factors&rdquo;.</li>
        <li><b>Litres and gas volumes</b> use typical densities and heat values.</li>
        <li><b>Steam or heat</b> bought or sold, carbon prices paid in India, and waste gases aren&apos;t handled.</li>
        <li><b>The EU defaults are due for review by December 2027.</b> The law was read on 7 December 2026.</li>
      </ul>

      <h2>Sources</h2>
      <ul>
        <li>Method: <A c="202502547">Regulation 2025/2547</A></li>
        <li>Defaults: <A c="202502621">Regulation 2025/2621</A>, corrected by <A c="202601740">2026/1740</A></li>
        <li>Free allocation: <A c="202502620">Regulation 2025/2620</A> and <A c="202601862">Decision 2026/1862</A></li>
        <li><a href="https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/price-cbam-certificates_en">Certificate prices</a> and <a href="https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/cbam-legislation-and-guidance_en">guidance</a> from the Commission</li>
      </ul>
    </article>
  );
}
