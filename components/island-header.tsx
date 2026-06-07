"use client"

import type { GameState } from "@/lib/game-types"
import { Droplet, Drumstick, Flame, Trees, Pill, Radio } from "lucide-react"
import { getTensionLabel } from "@/lib/game-data"

const WEATHER_ICON: Record<string, string> = {
  Soleil: "☀️", Nuageux: "☁️", Pluie: "🌧️",
  Tempête: "⛈️", Canicule: "🔥", Brouillard: "🌫️",
}

function Stat({
  icon, label, value, tone = "default",
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  tone?: "default" | "warn"
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5 rounded-lg bg-secondary/60 px-2 py-1.5">
      <span className={tone === "warn" ? "text-destructive" : "text-muted-foreground"}>
        {icon}
      </span>
      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">{value}</span>
      <span className="text-[9px] uppercase tracking-wide text-muted-foreground">{label}</span>
    </div>
  )
}

export function IslandHeader({ state }: { state: GameState }) {
  const alive = state.survivors.filter((s) => s.alive).length
  const tension = state.island.tensionAB
  const tensionColor =
    tension < 30 ? "text-emerald-400"
    : tension < 60 ? "text-amber-400"
    : "text-destructive"

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 px-3 pb-2 pt-2.5 backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">
            Jour {state.day} · {state.phase}
          </span>
          <span className={`text-[10px] font-semibold ${tensionColor}`}>
            {getTensionLabel(tension)} ({tension})
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1">
          <span className="text-sm leading-none">{WEATHER_ICON[state.weather.kind] ?? "🌍"}</span>
          <span className="text-[11px] font-medium text-foreground">{state.weather.kind}</span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1">
        <Stat icon={<Droplet className="size-3.5" />} label="Eau" value={state.island.reserveEau}
          tone={state.island.reserveEau < 15 ? "warn" : "default"} />
        <Stat icon={<Drumstick className="size-3.5" />} label="Vivres" value={state.island.reserveNourriture}
          tone={state.island.reserveNourriture < 15 ? "warn" : "default"} />
        <Stat icon={<Trees className="size-3.5" />} label="Bois" value={state.island.bois} />
        <Stat icon={<Pill className="size-3.5" />} label="Médic" value={state.island.medicaments} />
        <Stat icon={<Flame className="size-3.5" />} label="Feu"
          value={state.island.feuActif ? "ON" : "OFF"}
          tone={state.island.feuActif ? "default" : "warn"} />
        <Stat icon={<Radio className="size-3.5" />} label="SOS" value={`${state.sauvetage}%`} />
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Sauvetage</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary transition-all duration-500"
            style={{ width: `${state.sauvetage}%` }} />
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">{alive}/10</span>
      </div>
    </header>
  )
}
