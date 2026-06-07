"use client"

import { useState } from "react"
import { useSurvivalGame } from "@/hooks/use-survival-game"
import { IslandHeader } from "@/components/island-header"
import { SurvivorTable } from "@/components/survivor-table"
import { StoryLog } from "@/components/story-log"
import { ActionPanel } from "@/components/action-panel"
import { GameOverOverlay } from "@/components/game-over-overlay"
import { SettingsPanel } from "@/components/settings-panel"
import { RotateCcw, Settings, Sparkles } from "lucide-react"

export default function Page() {
  const {
    state,
    groupA,
    groupB,
    selectedSurvivor,
    selectSurvivor,
    submitSurvivorAction,
    submitCraftAnswer,
    craftQuestions,
    craftAnswers,
    restart,
    settings,
    saveSettings,
    useAI,
    aiThinking,
    aiError,
  } = useSurvivalGame()

  const [settingsOpen, setSettingsOpen] = useState(false)

  if (!state) {
    return (
      <main className="flex h-[100dvh] items-center justify-center bg-background">
        <p className="animate-pulse font-mono text-sm text-muted-foreground">Préparation de l&apos;île…</p>
      </main>
    )
  }

  const actionsAIds = state.actionsA.map((a) => a.survivorId)
  const actionsBIds = state.actionsB.map((a) => a.survivorId)

  const isGroupAActive = state.turnPhase === "waiting_a"
  const isGroupBActive = state.turnPhase === "waiting_b"
  const inCraft = state.turnPhase === "craft_dialog"

  return (
    <main className="relative mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden bg-background">
      {/* Barre supérieure */}
      <div className="flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <div className="flex items-center gap-1.5">
          <h1 className="text-[13px] font-bold uppercase tracking-[0.18em] text-foreground">
            Île Perdue
          </h1>
          {useAI && (
            <span className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
              <Sparkles className="size-3" />
              IA Hardcore
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={restart}
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground active:bg-secondary">
            <RotateCcw className="size-[18px]" />
          </button>
          <button type="button" onClick={() => setSettingsOpen(true)}
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground active:bg-secondary">
            <Settings className="size-[18px]" />
          </button>
        </div>
      </div>

      <IslandHeader state={state} />

      {/* Zone défilante : 2 groupes + récit */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {/* Groupe A */}
        <SurvivorTable
          survivors={groupA}
          group="A"
          playerLabel="Joueur 1"
          playerColor="bg-sky-500/20 text-sky-400"
          onSelect={isGroupAActive && !inCraft && !aiThinking ? selectSurvivor : undefined}
          selectedId={selectedSurvivor?.group === "A" ? selectedSurvivor.id : null}
          actionsPlanned={actionsAIds}
          isActive={isGroupAActive}
        />

        {/* Séparateur avec tension */}
        <div className="mx-3 my-1 flex items-center gap-2">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[9px] uppercase tracking-widest text-muted-foreground">vs</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Groupe B */}
        <SurvivorTable
          survivors={groupB}
          group="B"
          playerLabel="Joueur 2"
          playerColor="bg-emerald-500/20 text-emerald-400"
          onSelect={isGroupBActive && !inCraft && !aiThinking ? selectSurvivor : undefined}
          selectedId={selectedSurvivor?.group === "B" ? selectedSurvivor.id : null}
          actionsPlanned={actionsBIds}
          isActive={isGroupBActive}
        />

        {/* Récit */}
        <div className="flex min-h-[140px] flex-1 flex-col py-1.5">
          <div className="mb-1 px-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Récit</h2>
          </div>
          <StoryLog log={state.log} />
        </div>
      </div>

      <ActionPanel
        state={state}
        selectedSurvivor={selectedSurvivor}
        onDeselectSurvivor={() => selectSurvivor(null)}
        onSubmitAction={submitSurvivorAction}
        onSubmitCraftAnswer={submitCraftAnswer}
        craftQuestions={craftQuestions}
        craftAnswers={craftAnswers}
        aiThinking={aiThinking}
        aiError={aiError}
      />

      {state.gameOver && <GameOverOverlay state={state} onRestart={restart} />}

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={saveSettings}
      />
    </main>
  )
}
