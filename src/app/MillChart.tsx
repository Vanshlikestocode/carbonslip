"use client";
import { useEffect, useMemo, useRef } from "react";
import { millSaving, ROUTES, type Plant, type Result } from "@/lib/engine";
import { eur } from "@/lib/format";

const XS = Array.from({ length: 23 }, (_, i) => 0.5 + i * 0.25);
const SHOWN = [1, 2, 3];
const COLOURS = ["#1b1f22", "#2f5468", "#0e6453"];

export default function MillChart({ plant, result }: { plant: Plant; result: Result }) {
  const box = useRef<HTMLDivElement>(null);
  const ok = result.verdict !== "incomplete";
  const lines = useMemo(() => (ok ? Object.entries(ROUTES).map(([id, name]) => ({ id, name, data: XS.map((x) => [x, Math.round(millSaving(plant, x, id))]) })) : []), [plant, ok]);

  useEffect(() => {
    if (!ok || !box.current) return;
    const el = box.current;
    let gone = false;
    let stop = () => {};
    void (async () => {
      const [core, { LineChart }, { GridComponent, TooltipComponent, MarkLineComponent, LegendComponent }, { SVGRenderer }] = await Promise.all([
        import("echarts/core"), import("echarts/charts"), import("echarts/components"), import("echarts/renderers"),
      ]);
      if (gone) return;
      core.use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, LegendComponent, SVGRenderer]);
      const chart = core.init(el, undefined, { renderer: "svg" });
      const font = getComputedStyle(document.body).fontFamily;
      chart.setOption({
        animation: false, textStyle: { fontFamily: font, color: "#1b1f22", fontSize: 13 }, color: COLOURS,
        legend: { top: 0, left: 0, itemGap: 16, textStyle: { fontSize: 13, color: "#1b1f22" } },
        grid: { left: 8, right: 20, top: 64, bottom: 34, containLabel: true },
        tooltip: { trigger: "axis", valueFormatter: (v: unknown) => eur(Number(v)), backgroundColor: "#1b1f22", borderWidth: 0, textStyle: { color: "#fbf7e8" } },
        xAxis: { type: "value", min: 0.5, max: 6, name: "Mill's emissions, t CO₂e per tonne of steel", nameLocation: "middle", nameGap: 28, splitLine: { show: false }, axisLine: { lineStyle: { color: "#1b1f22" } } },
        yAxis: { type: "value", axisLabel: { formatter: (v: number) => (v >= 1000 ? `€${v / 1000}k` : `€${v}`) }, splitLine: { lineStyle: { color: "#ddd5b8" } } },
        series: lines.map((l, i) => ({
          type: "line", name: l.name, data: l.data, showSymbol: false, lineStyle: { width: 3, type: (["solid", "dashed", "dotted"] as const)[i] },
          ...(i === 0 && { markLine: { symbol: "none", silent: true, lineStyle: { color: "#b8340c", type: "solid", width: 1.5 }, label: { formatter: "Your saving now", position: "insideStartTop", color: "#b8340c", fontSize: 13 }, data: [{ yAxis: Math.round(result.saving) }] } }),
        })),
      });
      const ro = new ResizeObserver(() => chart.resize());
      ro.observe(el);
      stop = () => { ro.disconnect(); chart.dispose(); };
    })();
    return () => { gone = true; stop(); };
  }, [lines, ok, result.saving]);

  if (!ok) return null;
  return (
    <section className="mill-what" aria-labelledby="mill-h">
      <h3 id="mill-h">What if your mill had a verified report?</h3>
      <p className="help">Most of your number is the mill&apos;s. This is your buyer&apos;s yearly saving if all your steel came with verified figures. A cleaner route also earns less free allocation, so ask the mill for both.</p>
      <div className="chart" ref={box} aria-hidden="true" />
      <div className="scroll" role="region" aria-label="Saving by mill, table" tabIndex={0}>
        <table>
          <caption>Saving a year, by how the mill makes steel</caption>
          <thead><tr><th scope="col">Mill&apos;s route</th>{SHOWN.map((x) => <th scope="col" key={x}>{x} t per t</th>)}</tr></thead>
          <tbody>{Object.entries(ROUTES).map(([id, name]) => <tr key={id}><th scope="row">{name}</th>{SHOWN.map((x) => <td key={x}>{eur(millSaving(plant, x, id))}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="quiet">The mill&apos;s free allocation is estimated from the EU benchmark for its route. The real figure is in its report.</p>
    </section>
  );
}
