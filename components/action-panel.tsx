"use client"

import { useEffect, useState } from "react"
import type { Survivor, GameState } from "@/lib/game-types"
import { useSpeechInput } from "@/hooks/use-speech-input"
import { Send, Mic, MicOff, Loader2, X, MessageCircleQuestion } from "lucide-react"
import { getTensionLabel } from "@/lib/game-data"

export function ActionPanel({
  state,
  selectedSurvivor,
  onDeselectSurvivor,
  onSubmitAction,
  onSubmitCraftAnswer,
  craftQuestions,
  craftAnswers,
  aiThinking,
  aiError,
}: {
  state: GameState
  selectedSurvivor: Survivor | null
  onDeselectSurvivor: () => void
  onSubmitAction: (text: string) => void
  onSubmitCraftAnswer: (answer: string) => void
  craftQuestions: string[]
  craftAnswers: string[]
  aiThinking?: boolean
  aiError?: string | null
}) {
  const [text, setText] = useState("")
  const { supported, listening, transcript, start, stop, reset } = useSpeechInput("fr-FR")

  useEffect(() => {
    if (transcript) setText(transcript)
  }, [transcript])

  // Reset le champ quand on change de survivant ou de phase
  useEffect(() => {
    setText("")
    reset()
  }, [selectedSurvivor?.id, state.turnPhase])

  const blocked = aiThinking
  const inCraft = state.turnPhase === "craft_dialog"
  const nextCraftQ = craftQuestions[craftAnswers.length]
  const turnPhase = state.turnPhase

  function submit() {
    const t = text.trim()
    if (!t || blocked) return
    if (inCraft) {
      onSubmitCraftAnswer(t)
    } else if (selectedSurvivor) {
      onSubmitAction(t)
    }
    setText("")
    reset()
    if (listening) stop()
  }

  function toggleMic() {
    if (blocked) return
    listening ? stop() : start()
  }

  // Labels d'état
  const phaseLabel = (() => {
    if (aiThinking) return null
    if (turnPhase === "waiting_a") return "Groupe A — programmez les actions de chacun"
    if (turnPhase === "waiting_b") return "Groupe B — programmez les actions de chacun"
    if (turnPhase === "craft_dialog") return "Répondez aux questions de craft"
    if (turnPhase === "resolving") return "Résolution en cours…"
    return null
  })()

  const tension = state.island.tensionAB
  const tensionColor =
    tension < 30 ? "text-emerald-400"
    : tension < 60 ? "text-amber-400"
    : "text-destructive"

  return (
    <div className="border-t border-border bg-background px-3 pb-3 pt-2.5">
      {/* Barre d'état du tour */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {aiThinking ? (
            <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              {state.turnPhase === "resolving" ? "L'IA résout le tour…" : "L'IA réfléchit…"}
            </span>
          ) : (
            <span className="text-[12px] font-medium text-foreground">{phaseLabel}</span>
          )}
        </div>
        <span className={`text-[11px] font-semibold ${tensionColor}`}>
          Tension A↔B: {getTensionLabel(tension)}
        </span>
      </div>

      {aiError && (
        <p className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
          {aiError}
        </p>
      )}

      {/* Zone craft : questions en attente */}
      {inCraft && nextCraftQ && (
        <div className="mb-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2">
          <div className="mb-1 flex items-center gap-1.5">
            <MessageCircleQuestion className="size-3.5 text-amber-400" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              Question de craft ({craftAnswers.length + 1}/{craftQuestions.length})
            </span>
          </div>
          <p className="text-[13px] text-foreground">{nextCraftQ}</p>
        </div>
      )}

      {/* Survivant sélectionné */}
      {selectedSurvivor && !inCraft && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2">
          <div>
            <span className="text-[12px] font-semibold text-primary">{selectedSurvivor.name}</span>
            <span className="ml-1.5 text-[11px] text-muted-foreground">({selectedSurvivor.job})</span>
            <p className="text-[10px] text-muted-foreground">Que doit-il faire ce tour ?</p>
          </div>
          <button
            type="button"
            onClick={onDeselectSurvivor}
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground active:bg-secondary"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Instructions si rien sélectionné */}
      {!selectedSurvivor && !inCraft && turnPhase !== "resolving" && !aiThinking && (
        <p className="mb-2 text-center text-[12px] text-muted-foreground">
          ↑ Sélectionne un personnage {turnPhase === "waiting_a" ? "du Groupe A" : "du Groupe B"} pour lui donner une action
        </p>
      )}

      {/* Champ texte + vocal */}
      {(selectedSurvivor || inCraft) && !aiThinking && (
        <div className="flex items-center gap-2">
          {supported && (
            <button
              type="button"
              onClick={toggleMic}
              disabled={blocked}
              aria-label={listening ? "Arrêter la dictée" : "Dicter"}
              className={`flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors disabled:opacity-40 ${
                listening
                  ? "animate-pulse border-destructive bg-destructive/20 text-destructive"
                  : "border-border bg-card text-foreground active:bg-secondary"
              }`}
            >
              {listening ? <Mic className="size-5" /> : <MicOff className="size-5" />}
            </button>
          )}
          <input
            type="text"
            inputMode="text"
            value={text}
            disabled={blocked}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submit() }}
            placeholder={
              inCraft
                ? "Votre réponse détaillée…"
                : listening
                ? "Parle maintenant…"
                : `Action de ${selectedSurvivor?.name}…`
            }
            className="h-12 flex-1 rounded-xl border border-border bg-card px-3.5 text-[16px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-40"
          />
          <button
            type="button"
            onClick={submit}
            disabled={blocked || !text.trim()}
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity active:opacity-80 disabled:opacity-40"
          >
            <Send className="size-5" />
          </button>
        </div>
      )}
    </div>
  )
}
