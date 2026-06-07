"use client"

import { useCallback, useEffect, useState } from "react"
import type {
  GameState,
  AISettings,
  CharacterAction,
  Survivor,
} from "@/lib/game-types"
import { DEFAULT_MODEL } from "@/lib/game-types"
import { createGame, livingGroup } from "@/lib/game-data"
import { logLine, resolveLocalTurn } from "@/lib/game-engine"
import {
  requestCraftQuestions,
  requestTurnResolution,
  applyAITurn,
} from "@/lib/ai-client"

const STORAGE_KEY = "ile-perdue-save-v3"
const SETTINGS_KEY = "ile-perdue-ai-settings-v2"

const DEFAULT_SETTINGS: AISettings = {
  apiKey: "",
  model: DEFAULT_MODEL,
  enabled: false,
}

export function useSurvivalGame() {
  const [state, setState] = useState<GameState | null>(null)
  const [settings, setSettings] = useState<AISettings>(DEFAULT_SETTINGS)
  const [aiThinking, setAiThinking] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  // Survivant actuellement sélectionné pour programmer une action
  const [selectedSurvivor, setSelectedSurvivor] = useState<Survivor | null>(null)
  // Phase craft : questions en attente
  const [craftQuestions, setCraftQuestions] = useState<string[]>([])
  const [craftAnswers, setCraftAnswers] = useState<string[]>([])
  const [craftActionDraft, setCraftActionDraft] = useState<CharacterAction | null>(null)

  // Chargement initial
  useEffect(() => {
    let loaded: GameState | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) loaded = JSON.parse(raw) as GameState
    } catch { loaded = null }
    setState(loaded ?? createGame())

    try {
      const rawS = localStorage.getItem(SETTINGS_KEY)
      if (rawS) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawS) })
    } catch { /* ignore */ }
  }, [])

  // Persistance
  useEffect(() => {
    if (!state) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* ignore */ }
  }, [state])

  const saveSettings = useCallback((next: AISettings) => {
    setSettings(next)
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }, [])

  const useAI = settings.enabled && settings.apiKey.trim().length > 0

  // ============================================================
  //  SÉLECTION D'UN SURVIVANT
  // ============================================================
  const selectSurvivor = useCallback((sv: Survivor | null) => {
    setSelectedSurvivor(sv)
    setCraftQuestions([])
    setCraftAnswers([])
    setCraftActionDraft(null)
    setAiError(null)
  }, [])

  // ============================================================
  //  SOUMISSION D'UNE ACTION POUR UN SURVIVANT
  // ============================================================
  const submitSurvivorAction = useCallback(
    async (description: string) => {
      if (!state || !selectedSurvivor || state.gameOver || aiThinking) return
      const sv = selectedSurvivor
      const group = sv.group
      const currentGroup = state.turnPhase === "waiting_a" ? "A" : "B"
      if (group !== currentGroup) return // mauvais joueur

      const action: CharacterAction = {
        survivorId: sv.id,
        survivorName: sv.name,
        group,
        description,
        craftAnswers: [],
        pendingCraftQuestions: [],
        craftDone: !useAI, // en mode local, pas de craft
      }

      if (useAI) {
        // L'IA décide si craft nécessaire
        setAiThinking(true)
        setAiError(null)
        try {
          const result = await requestCraftQuestions(action, state, settings.apiKey, settings.model)
          if (result.needsCraft) {
            // On entre en mode craft dialog
            setCraftActionDraft(action)
            setCraftQuestions(result.questions)
            setCraftAnswers([])
            setState((prev) => {
              if (!prev) return prev
              const next = structuredClone(prev) as GameState
              next.turnPhase = "craft_dialog"
              next.activeCraftAction = action
              if (result.contextNote) {
                logLine(next, `🔧 ${result.contextNote}`, "craft")
              }
              result.questions.forEach((q, i) => {
                logLine(next, `❓ Q${i + 1}: ${q}`, "craft")
              })
              return next
            })
          } else {
            // Pas de craft : action directe
            finalizeAction(action, group)
          }
        } catch (err: any) {
          setAiError(err?.message || "Erreur IA inconnue.")
        } finally {
          setAiThinking(false)
        }
      } else {
        finalizeAction(action, group)
      }
    },
    [state, selectedSurvivor, aiThinking, useAI, settings],
  )

  // Ajoute l'action finalisée dans le state
  const finalizeAction = useCallback(
    (action: CharacterAction, group: "A" | "B") => {
      setState((prev) => {
        if (!prev) return prev
        const next = structuredClone(prev) as GameState
        if (group === "A") {
          next.actionsA.push(action)
          logLine(next, `[A] ${action.survivorName} → « ${action.description} »`, "system", "A")
          if (next.actionsA.length >= livingGroup(next, "A").length) {
            next.turnPhase = "waiting_b"
            logLine(next, "✅ Groupe A : toutes les actions sont programmées. Au tour du Groupe B.", "system")
          }
        } else {
          next.actionsB.push(action)
          logLine(next, `[B] ${action.survivorName} → « ${action.description} »`, "system", "B")
          if (next.actionsB.length >= livingGroup(next, "B").length) {
            next.turnPhase = "resolving"
            logLine(next, "✅ Groupe B : toutes les actions sont programmées. Résolution en cours…", "system")
          }
        }
        next.activeCraftAction = null
        return next
      })
      setSelectedSurvivor(null)
      setCraftQuestions([])
      setCraftAnswers([])
      setCraftActionDraft(null)
    },
    [],
  )

  // ============================================================
  //  RÉPONSE AUX QUESTIONS DE CRAFT
  // ============================================================
  const submitCraftAnswer = useCallback(
    (answer: string) => {
      const newAnswers = [...craftAnswers, answer]
      setCraftAnswers(newAnswers)

      if (craftActionDraft && newAnswers.length >= craftQuestions.length) {
        // Toutes les réponses fournies : finaliser l'action avec le craft
        const enriched: CharacterAction = {
          ...craftActionDraft,
          craftAnswers: newAnswers,
          craftDone: true,
        }
        setState((prev) => {
          if (!prev) return prev
          const next = structuredClone(prev) as GameState
          newAnswers.forEach((a, i) => {
            logLine(next, `💬 R${i + 1}: ${a}`, "craft")
          })
          next.turnPhase = craftActionDraft.group === "A" ? "waiting_a" : "waiting_b"
          return next
        })
        finalizeAction(enriched, craftActionDraft.group)
      } else {
        setState((prev) => {
          if (!prev) return prev
          const next = structuredClone(prev) as GameState
          logLine(next, `💬 R${newAnswers.length}: ${answer}`, "craft")
          return next
        })
      }
    },
    [craftAnswers, craftQuestions, craftActionDraft, finalizeAction],
  )

  // ============================================================
  //  RÉSOLUTION DU TOUR COMPLET
  // ============================================================
  const resolveTurn = useCallback(async () => {
    if (!state || state.gameOver || state.turnPhase !== "resolving") return

    if (useAI) {
      setAiThinking(true)
      setAiError(null)
      try {
        const allActions = [...state.actionsA, ...state.actionsB]
        const result = await requestTurnResolution(state, allActions, settings.apiKey, settings.model)
        const next = applyAITurn(state, allActions, result)
        setState(next)
      } catch (err: any) {
        setAiError(err?.message || "Erreur IA inconnue.")
        // Fallback local
        setState(resolveLocalTurn(state))
      } finally {
        setAiThinking(false)
      }
    } else {
      setState(resolveLocalTurn(state))
    }
    setSelectedSurvivor(null)
  }, [state, useAI, settings])

  // Auto-résolution quand le turnPhase passe à "resolving"
  useEffect(() => {
    if (state?.turnPhase === "resolving" && !aiThinking) {
      resolveTurn()
    }
  }, [state?.turnPhase])

  const restart = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY) } catch { /* ignore */ }
    setState(createGame())
    setSelectedSurvivor(null)
    setCraftQuestions([])
    setCraftAnswers([])
    setCraftActionDraft(null)
    setAiError(null)
  }, [])

  // Survivants par groupe
  const groupA = state?.survivors.filter((s) => s.group === "A") ?? []
  const groupB = state?.survivors.filter((s) => s.group === "B") ?? []

  return {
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
  }
}
