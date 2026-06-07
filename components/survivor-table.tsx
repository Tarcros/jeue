"use client"

import type { Survivor, CharacterAction } from "@/lib/game-types"
import { Gauge } from "./gauge"
import { Droplet, Drumstick, HeartPulse, Brain, Package } from "lucide-react"

export function SurvivorTable({
  survivors,
  group,
  playerLabel,
  playerColor,
  onSelect,
  selectedId,
  actionsPlanned,
  isActive,
}: {
  survivors: Survivor[]
  group: "A" | "B"
  playerLabel: string
  playerColor: string
  onSelect?: (sv: Survivor) => void
  selectedId?: number | null
  actionsPlanned: number[]  // IDs des survivants ayant déjà une action
  isActive: boolean         // est-ce que ce groupe doit jouer ?
}) {
  return (
    <section className="px-3 py-2" aria-label={`Groupe ${group}`}>
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-5 items-center rounded-full px-2 text-[10px] font-bold uppercase tracking-wider ${playerColor}`}
          >
            Groupe {group}
          </span>
          <span className="text-[10px] text-muted-foreground">{playerLabel}</span>
          {isActive && (
            <span className="animate-pulse rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground">
              À JOUER
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 pr-1 text-muted-foreground">
          <Droplet className="size-3" style={{ color: "var(--gauge-water)" }} />
          <Drumstick className="size-3" style={{ color: "var(--gauge-food)" }} />
          <HeartPulse className="size-3" style={{ color: "var(--gauge-health)" }} />
          <Brain className="size-3" style={{ color: "var(--gauge-mental)" }} />
        </div>
      </div>

      <ul className="flex flex-col gap-1">
        {survivors.map((s) => {
          const hasAction = actionsPlanned.includes(s.id)
          const isSelected = selectedId === s.id
          const clickable = isActive && s.alive && !hasAction && onSelect

          return (
            <li
              key={s.id}
              onClick={() => clickable && onSelect(s)}
              className={`rounded-lg border px-2.5 py-2 transition-all ${
                !s.alive
                  ? "border-border bg-card/40 opacity-50"
                  : isSelected
                  ? "border-primary bg-primary/10"
                  : hasAction
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : clickable
                  ? "cursor-pointer border-border bg-card active:bg-secondary/80 hover:border-primary/50"
                  : "border-border bg-card opacity-60"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`truncate text-[13px] font-semibold ${
                        s.alive ? "text-foreground" : "text-muted-foreground line-through"
                      }`}
                    >
                      {s.name}
                    </span>
                    {hasAction && (
                      <span className="text-[10px] text-emerald-400">✓</span>
                    )}
                    {!s.alive && <span className="text-[10px]">💀</span>}
                  </div>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {s.alive ? s.job : `† ${s.causeOfDeath ?? "décédé·e"}`}
                  </span>
                  {s.alive && s.inventory.length > 0 && (
                    <span className="flex items-center gap-1 truncate text-[9px] text-muted-foreground/60">
                      <Package className="size-2.5 shrink-0" />
                      {s.inventory.slice(0, 3).join(", ")}
                      {s.inventory.length > 3 && "…"}
                    </span>
                  )}
                </div>

                {s.alive ? (
                  <div className="grid w-[54%] grid-cols-2 gap-x-2 gap-y-1">
                    <Gauge value={s.eau} kind="eau" />
                    <Gauge value={s.nourriture} kind="nourriture" />
                    <Gauge value={s.sante} kind="sante" />
                    <Gauge value={s.mental} kind="mental" />
                  </div>
                ) : (
                  <span className="w-[54%] text-right text-[10px] uppercase tracking-wide text-muted-foreground">
                    Hors-jeu
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
