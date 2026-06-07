"use client"

import { useEffect, useState } from "react"
import type { AISettings } from "@/lib/game-types"
import { DEFAULT_MODEL } from "@/lib/game-types"
import { X, KeyRound, Cpu, ExternalLink } from "lucide-react"

const MODELS = [
  { id: "meta-llama/llama-3-8b-instruct:free", label: "Llama 3 8B (gratuit)" },
  { id: "meta-llama/llama-3.1-8b-instruct:free", label: "Llama 3.1 8B (gratuit)" },
  { id: "mistralai/mistral-7b-instruct:free", label: "Mistral 7B (gratuit)" },
  { id: "google/gemma-2-9b-it:free", label: "Gemma 2 9B (gratuit)" },
]

export function SettingsPanel({
  open,
  settings,
  onClose,
  onSave,
}: {
  open: boolean
  settings: AISettings
  onClose: () => void
  onSave: (s: AISettings) => void
}) {
  const [apiKey, setApiKey] = useState(settings.apiKey)
  const [model, setModel] = useState(settings.model || DEFAULT_MODEL)
  const [enabled, setEnabled] = useState(settings.enabled)

  useEffect(() => {
    if (open) {
      setApiKey(settings.apiKey)
      setModel(settings.model || DEFAULT_MODEL)
      setEnabled(settings.enabled)
    }
  }, [open, settings])

  if (!open) return null

  function save() {
    onSave({ apiKey: apiKey.trim(), model, enabled })
    onClose()
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-sm">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-foreground">
          Paramètres
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer les paramètres"
          className="flex size-9 items-center justify-center rounded-lg text-muted-foreground active:bg-secondary"
        >
          <X className="size-5" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {/* Activation IA */}
        <div className="mb-5 flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
          <div className="pr-3">
            <p className="text-[14px] font-semibold text-foreground">
              Maître du jeu IA
            </p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Génère l&apos;histoire et les stats via OpenRouter. Désactivé =
              moteur local hors-ligne.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => setEnabled((v) => !v)}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
              enabled ? "bg-primary" : "bg-secondary"
            }`}
          >
            <span
              className={`absolute top-1 size-5 rounded-full bg-background transition-transform ${
                enabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Clé API */}
        <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <KeyRound className="size-3.5" />
          Clé API OpenRouter
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-or-v1-…"
          autoComplete="off"
          spellCheck={false}
          className="mb-1.5 h-12 w-full rounded-xl border border-border bg-card px-3.5 font-mono text-[16px] text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          aria-label="Clé API OpenRouter"
        />
        <a
          href="https://openrouter.ai/keys"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-5 inline-flex items-center gap-1 text-[11px] text-primary"
        >
          Obtenir une clé gratuite sur openrouter.ai
          <ExternalLink className="size-3" />
        </a>

        {/* Modèle */}
        <label className="mb-1.5 mt-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Cpu className="size-3.5" />
          Modèle
        </label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="mb-1 h-12 w-full rounded-xl border border-border bg-card px-3 text-[16px] text-foreground focus:border-primary focus:outline-none"
          aria-label="Modèle IA"
        >
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          La clé est stockée uniquement sur cet appareil (localStorage) et
          envoyée directement à OpenRouter depuis ton navigateur.
        </p>
      </div>

      <footer className="border-t border-border px-4 py-3">
        <button
          type="button"
          onClick={save}
          className="h-12 w-full rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground active:opacity-80"
        >
          Enregistrer
        </button>
      </footer>
    </div>
  )
}
