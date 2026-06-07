"use client"

import type { GaugeKey } from "@/lib/game-types"

const GAUGE_COLORS: Record<GaugeKey, string> = {
  eau: "var(--gauge-water)",
  nourriture: "var(--gauge-food)",
  sante: "var(--gauge-health)",
  mental: "var(--gauge-mental)",
}

export function Gauge({
  value,
  kind,
  compact = false,
}: {
  value: number
  kind: GaugeKey
  compact?: boolean
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)))
  const color = GAUGE_COLORS[kind]
  const critical = v < 20
  return (
    <div className="flex items-center gap-1.5">
      <div
        className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
        role="meter"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={kind}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${v}%`,
            backgroundColor: color,
            opacity: critical ? 0.9 : 1,
            boxShadow: critical ? `0 0 6px ${color}` : "none",
          }}
        />
      </div>
      {!compact && (
        <span
          className={`w-7 text-right font-mono text-[11px] tabular-nums ${
            critical ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {v}
        </span>
      )}
    </div>
  )
}
