"use client"

import type { GameState } from "@/lib/game-types"

export function GameOverOverlay({
  state,
  onRestart,
}: {
  state: GameState
  onRestart: () => void
}) {
  const alive = state.survivors.filter((s) => s.alive).length
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/95 px-6 backdrop-blur">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center">
        <span className="text-4xl">{state.victory ? "🚁" : "💀"}</span>
        <h2 className="text-balance text-xl font-bold text-foreground">
          {state.victory ? "Sauvés !" : "Fin de l'aventure"}
        </h2>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {state.victory
            ? `Après ${state.day} jours de lutte, ${alive} survivant(s) ont été secourus. L'île ne vous oubliera pas.`
            : `Vous avez tenu ${state.day} jours sur l'île. ${alive === 0 ? "Aucun survivant n'a vu les secours arriver." : `Il restait ${alive} survivant(s), mais l'espoir s'est éteint.`}`}
        </p>
        <button
          type="button"
          onClick={onRestart}
          className="mt-1 h-12 w-full rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground active:opacity-80"
        >
          Nouvelle partie
        </button>
      </div>
    </div>
  )
}
