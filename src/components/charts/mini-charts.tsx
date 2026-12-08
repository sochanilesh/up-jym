"use client";

import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ChartType,
  type ScriptableContext,
} from "chart.js";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

// Register only what these micro-charts use, so the bundle stays small.
Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
);

const TRACK = "#2a3241";
const RING_TRACK = "#1e293b";

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const tooltip = {
  enabled: true,
  displayColors: false,
  backgroundColor: "#1c2331",
  borderColor: "rgba(255,255,255,0.08)",
  borderWidth: 1,
  titleColor: "#94a3b8",
  bodyColor: "#f8fafc",
  titleFont: { size: 11, weight: 500 as const },
  bodyFont: { size: 12, weight: 600 as const },
  padding: 8,
  cornerRadius: 8,
  caretSize: 0,
};

const hiddenScales = {
  x: { display: false, grid: { display: false } },
  y: { display: false, grid: { display: false }, beginAtZero: true },
};

/**
 * Mounts a Chart.js chart on a canvas and rebuilds it only when `dataKey`
 * changes (e.g. after a live refresh brings new numbers).
 */
function useChart<T extends ChartType>(build: () => ChartConfiguration<T>, dataKey: string) {
  const ref = useRef<HTMLCanvasElement>(null);
  const buildRef = useRef(build);
  useEffect(() => {
    buildRef.current = build;
  });

  useEffect(() => {
    if (!ref.current) return;
    const config = buildRef.current();
    config.options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: reducedMotion() ? false : { duration: 700, easing: "easeOutQuart" },
      ...config.options,
    } as ChartConfiguration<T>["options"];
    const chart = new Chart(ref.current, config);
    return () => chart.destroy();
  }, [dataKey]);

  return ref;
}

function gradientFill(rgb: string) {
  return (ctx: ScriptableContext<"line">) => {
    const { chart } = ctx;
    const area = chart.chartArea;
    if (!area) return `rgba(${rgb},0.15)`;
    const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    g.addColorStop(0, `rgba(${rgb},0.32)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    return g;
  };
}

/** Smooth line with a soft gradient fill underneath. Nulls leave a gap. */
export function LineSparkline({
  data,
  labels,
  color,
  rgb,
  unit,
  className,
  label,
}: {
  data: (number | null)[];
  labels: string[];
  color: string;
  /** Same colour as "r,g,b" for the gradient. */
  rgb: string;
  unit: string;
  label: string;
  className?: string;
}) {
  const ref = useChart<"line">(
    () => ({
      type: "line",
      data: {
        labels,
        datasets: [
          {
            data,
            borderColor: color,
            borderWidth: 2,
            backgroundColor: gradientFill(rgb),
            fill: "start",
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 3.5,
            pointHoverBackgroundColor: color,
            pointHoverBorderColor: "#11151d",
            pointHoverBorderWidth: 2,
          },
        ],
      },
      options: {
        layout: { padding: { top: 4, bottom: 1 } },
        interaction: { mode: "index", intersect: false },
        scales: hiddenScales,
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltip, callbacks: { label: (c) => `${c.formattedValue} ${unit}` } },
        },
      },
    }),
    JSON.stringify([data, labels]),
  );
  return (
    <div className={cn("relative h-11", className)}>
      <canvas ref={ref} role="img" aria-label={label} />
    </div>
  );
}

/** Rounded vertical bars. `highlight` picks which bars use the accent colour. */
export function BarSparkline({
  data,
  labels,
  color,
  unit,
  label,
  highlight,
  className,
  digits = 0,
}: {
  data: number[];
  labels: string[];
  color: string;
  unit: string;
  label: string;
  /** Indexes drawn in `color`; the rest use the muted track colour. Default: all. */
  highlight?: number[];
  className?: string;
  digits?: number;
}) {
  const ref = useChart<"bar">(
    () => {
      const max = Math.max(0, ...data);
      return {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              // A sliver for empty hours keeps the strip readable as a timeline.
              data: data.map((v) => (v > 0 ? v : max > 0 ? max * 0.04 : 0.04)),
              backgroundColor: data.map((v, i) => (v > 0 && (!highlight || highlight.includes(i)) ? color : TRACK)),
              hoverBackgroundColor: color,
              borderRadius: 4,
              borderSkipped: false,
              categoryPercentage: 0.9,
              barPercentage: 0.82,
            },
          ],
        },
        options: {
          scales: { ...hiddenScales, y: { ...hiddenScales.y, suggestedMax: max > 0 ? undefined : 1 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              ...tooltip,
              callbacks: { label: (c) => `${data[c.dataIndex].toFixed(digits)} ${unit}` },
            },
          },
        },
      };
    },
    JSON.stringify([data, labels, highlight]),
  );
  return (
    <div className={cn("relative h-11", className)}>
      <canvas ref={ref} role="img" aria-label={label} />
    </div>
  );
}

/** Progress ring: `value` of `total`, with rounded ends on a dark track. */
export function RingChart({
  value,
  total,
  color,
  label,
  className,
}: {
  value: number;
  total: number;
  color: string;
  label: string;
  className?: string;
}) {
  const ref = useChart<"doughnut">(
    () => {
      const rest = Math.max(0, total - value);
      return {
        type: "doughnut",
        data: {
          datasets: [
            {
              data: total > 0 ? [value, rest] : [0, 1],
              backgroundColor: [color, RING_TRACK],
              hoverBackgroundColor: [color, RING_TRACK],
              borderWidth: 0,
              borderRadius: value > 0 && rest > 0 ? 20 : 0,
            },
          ],
        },
        options: {
          cutout: "76%",
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
        },
      };
    },
    JSON.stringify([value, total]),
  );
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className={cn("relative h-14 w-14 shrink-0", className)}>
      <canvas ref={ref} role="img" aria-label={label} />
      <span className="tabular absolute inset-0 grid place-items-center text-[11px] font-bold text-text">{pct}%</span>
    </div>
  );
}
