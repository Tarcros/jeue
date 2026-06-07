"use client"

import { useEffect, useRef } from "react"
import type { LogEntry } from "@/lib/game-types"

const TONE_STYLE: Record<LogEntry["tone"], string> = {
  neutral: "text-foreground/90",
  good: "text-emerald-400",
  bad: "text-amber-400",
  danger: "text-destructive",
  system: "text-muted-foreground italic",
  craft: "text-amber-300",
  tension: "text-purple-400",
}

const GROUP_PREFIX: Record<string, string> = {
  A: "text-sky-400",
  B: "text-emerald-400",
}

export function StoryLog({ log }: { log: LogEntry[] }) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [log.length])

  return (
    <section
      aria-label="Récit"
      className="mx-3 flex-1 overflow-y-auto rounded-xl border border-border bg-card/50 p-3"
    >
      <div className="flex flex-col gap-2">
        {log.map((entry, i) => (
          <p key={i} className={`text-[13px] leading-relaxed ${TONE_STYLE[entry.tone]}`}>
            <span className="mr-1 font-mono text-[9px] text-muted-foreground/60">
              J{entry.day}·{entry.phase.slice(0, 3)}
            </span>
            {entry.group && (
              <span className={`mr-1 font-mono text-[9px] font-bold ${GROUP_PREFIX[entry.group] ?? ""}`}>
                [{entry.group}]
              </span>
            )}
            {entry.text}
          </p>
        ))}
        <div ref={endRef} />
      </div>
    </section>
  )
}
