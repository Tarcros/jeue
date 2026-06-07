"use client"

// Hook de dictée vocale basé sur la Web Speech API (navigateur, hors-ligne).
import { useCallback, useEffect, useRef, useState } from "react"

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
}

export function useSpeechInput(lang = "fr-FR") {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState("")
  const recRef = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const Ctor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition
    if (Ctor) setSupported(true)
  }, [])

  const start = useCallback(() => {
    if (typeof window === "undefined") return
    const Ctor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition
    if (!Ctor) return

    // Réinitialise toute instance précédente
    try {
      recRef.current?.abort()
    } catch {
      /* ignore */
    }

    const rec: SpeechRecognitionLike = new Ctor()
    rec.lang = lang
    rec.continuous = false
    rec.interimResults = true
    setTranscript("")

    rec.onresult = (e: any) => {
      let text = ""
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript
      }
      setTranscript(text)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)

    recRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }, [lang])

  const stop = useCallback(() => {
    try {
      recRef.current?.stop()
    } catch {
      /* ignore */
    }
    setListening(false)
  }, [])

  const reset = useCallback(() => setTranscript(""), [])

  return { supported, listening, transcript, start, stop, reset }
}
