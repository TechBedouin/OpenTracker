"use client";

import * as React from "react";
import * as d3 from "d3";
import { cn } from "@/lib/utils";
import type { MoodTimelinePoint } from "@/lib/mind/mood";

interface MoodTimelineProps {
  data: MoodTimelinePoint[];
  height?: number;
  className?: string;
  emptyLabel?: string;
}

interface HoverState {
  point: MoodTimelinePoint;
  x: number;
  y: number;
}

export function MoodTimeline({ data, height = 320, className, emptyLabel = "Log a check-in to see your timeline." }: MoodTimelineProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [size, setSize] = React.useState({ width: 720, height });
  const [hover, setHover] = React.useState<HoverState | null>(null);

  React.useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        setSize((prev) => ({ ...prev, width: w }));
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    if (data.length === 0) return;
    const { width } = size;
    const margin = { top: 24, right: 24, bottom: 32, left: 40 };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = Math.max(120, height - margin.top - margin.bottom);

    const xExtent = d3.extent(data, (d) => d.at) as [Date, Date];
    const x = d3
      .scaleTime()
      .domain(xExtent[0] && xExtent[1] ? xExtent : [new Date(Date.now() - 90 * 86400000), new Date()])
      .range([0, innerWidth]);
    const y = d3.scaleLinear().domain([1, 10]).range([innerHeight, 0]);

    const root = svg
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    root
      .append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(
        d3
          .axisBottom<Date>(x)
          .ticks(Math.max(2, Math.min(7, Math.floor(innerWidth / 120))))
          .tickFormat((d) => d3.timeFormat("%b %d")(d as Date))
      )
      .selectAll("text")
      .attr("fill", "hsl(var(--muted-foreground))")
      .attr("font-size", "10px");

    root
      .append("g")
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}`))
      .selectAll("text")
      .attr("fill", "hsl(var(--muted-foreground))")
      .attr("font-size", "10px");

    root
      .selectAll(".gridline")
      .data([2, 4, 6, 8, 10])
      .enter()
      .append("line")
      .attr("class", "gridline")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => y(d))
      .attr("y2", (d) => y(d))
      .attr("stroke", "hsl(var(--white) / 0.06)")
      .attr("stroke-dasharray", "2 4");

    const area = d3
      .area<MoodTimelinePoint>()
      .curve(d3.curveCatmullRom.alpha(0.5))
      .x((d) => x(d.at))
      .y0(innerHeight)
      .y1((d) => y(d.score));

    const line = d3
      .line<MoodTimelinePoint>()
      .curve(d3.curveCatmullRom.alpha(0.5))
      .x((d) => x(d.at))
      .y((d) => y(d.score));

    const gradient = svg.append("defs").append("linearGradient");
    gradient
      .attr("id", "moodFill")
      .attr("x1", "0%")
      .attr("x2", "0%")
      .attr("y1", "0%")
      .attr("y2", "100%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "hsl(var(--primary))").attr("stop-opacity", 0.4);
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "hsl(var(--primary))").attr("stop-opacity", 0);

    root
      .append("path")
      .datum(data)
      .attr("fill", "url(#moodFill)")
      .attr("d", area);

    root
      .append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "hsl(var(--primary))")
      .attr("stroke-width", 2)
      .attr("d", line);

    root
      .selectAll(".point")
      .data(data)
      .enter()
      .append("circle")
      .attr("class", "point")
      .attr("cx", (d) => x(d.at))
      .attr("cy", (d) => y(d.score))
      .attr("r", 2.5)
      .attr("fill", "hsl(var(--primary))")
      .attr("opacity", 0.8);

    const trades = root
      .selectAll<SVGCircleElement, MoodTimelinePoint>(".trade")
      .data(data.filter((d) => d.tradeId))
      .enter()
      .append("circle")
      .attr("class", "trade")
      .attr("cx", (d) => x(d.at))
      .attr("cy", (d) => y(d.score))
      .attr("r", 5)
      .attr("stroke", "hsl(var(--background))")
      .attr("stroke-width", 2)
      .attr("fill", (d) =>
        d.tradePnl === null
          ? "hsl(var(--muted-foreground))"
          : d.tradePnl >= 0
            ? "hsl(var(--success))"
            : "hsl(var(--destructive))"
      )
      .style("cursor", "pointer");

    trades
      .on("mouseenter", (event, d) => {
        const target = event.currentTarget as SVGCircleElement;
        const cx = Number(target.getAttribute("cx") ?? 0);
        const cy = Number(target.getAttribute("cy") ?? 0);
        setHover({ point: d, x: cx + margin.left, y: cy + margin.top });
      })
      .on("mouseleave", () => setHover(null));
  }, [data, size, height]);

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3", className)}
    >
      {data.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${size.width} ${height}`}
          width="100%"
          height={height}
          aria-label="Mood timeline"
        />
      )}
      {hover ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-white/[0.08] bg-zinc-950/95 p-2 text-xs text-foreground shadow-xl"
          style={{ left: hover.x, top: hover.y - 8 }}
        >
          <p className="font-semibold">
            {formatDateTime(hover.point.at)} · {hover.point.score.toFixed(1)}/10
          </p>
          {hover.point.tradeId ? (
            <p className="text-[10px] text-muted-foreground">
              {hover.point.tradeDirection ?? ""} ·{" "}
              {hover.point.tradePnl === null
                ? "open"
                : hover.point.tradePnl >= 0
                  ? `+${hover.point.tradePnl.toFixed(2)}`
                  : hover.point.tradePnl.toFixed(2)}
              {hover.point.dqs !== null ? ` · DQS ${hover.point.dqs}` : ""}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function formatDateTime(d: Date) {
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
