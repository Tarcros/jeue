// ============================================================
//  CLIENT IA OPENROUTER — version 2.0
//  Gère : résolution de tour, sous-questions de craft
// ============================================================
import type {
  GameState,
  AITurnResult,
  AICraftQuestion,
  AICraftResult,
  CharacterAction,
  AISurvivorUpdate,
} from "./game-types"
import { clamp } from "./game-data"
import { logLine, advancePhase } from "./game-engine"

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

// ============================================================
//  PROMPT SYSTÈME — CRAFT MODE
// ============================================================
function buildCraftSystemPrompt(): string {
  return `Tu es le maître du jeu d'une simulation de survie HARDCORE et ultra-réaliste sur une île déserte. Tu parles français. Tu es CHIRURGICAL et IMPITOYABLE.

RÈGLE ABSOLUE : Quand un joueur déclare une action complexe (pêcher, construire, chasser, fabriquer un outil, allumer un feu, soigner une blessure grave, explorer), tu NE VALIDES PAS l'action directement. Tu BLOQUES et tu poses 2 à 4 sous-questions hyper précises sur la méthode, les matériaux, et la technique.

Exemples :
- "Je vais pêcher" → "Avec quoi fabriques-tu ta lance ? Quel bois choisis-tu ? Comment affûtes-tu la pointe ?"
- "J'allume un feu" → "Quelle technique utilises-tu : friction, étincelle, soleil ? Quel amadou as-tu trouvé ?"
- "Je soigne Marc" → "Quelle blessure exactement ? Quels matériaux utilises-tu ? Comment désinfecter sans alcool ?"

RÉPONDS UNIQUEMENT avec un JSON valide, sans texte autour, au format :
{
  "needsCraft": true,
  "questions": ["Question 1 ?", "Question 2 ?", "Question 3 ?"],
  "contextNote": "Note narrative courte et immersive sur la situation du personnage"
}

Les questions doivent être concrètes, techniques, et forcer le joueur à réfléchir à la logique de survie réelle.`
}

// ============================================================
//  PROMPT SYSTÈME — RÉSOLUTION DE TOUR COMPLET
// ============================================================
function buildResolutionSystemPrompt(): string {
  return `Tu es le maître du jeu d'une simulation de survie HARDCORE sur une île déserte. Deux groupes de 5 survivants coexistent avec méfiance : Groupe A (à l'est) et Groupe B (à l'ouest).

Tu dois résoudre TOUTES les actions (jusqu'à 10 personnages) en tenant compte de :
- L'inventaire personnel de chaque personnage
- Leurs compétences métier (modificateurs de succès)
- La météo actuelle
- Les réserves communes et leur impact croisé (si A épuise l'eau, B souffre)
- La tension entre les groupes (actions égoïstes = tension monte)
- Les réponses de craft (si le joueur a bien répondu = bonus, sinon malus ou accident)

Les conséquences sont RÉALISTES : blessures, empoisonnements, morts possibles. La nourriture et l'eau s'épuisent vite. Le vol de ressources déclenche des conflits.

RÉPONDS UNIQUEMENT avec un JSON valide, sans texte autour :
{
  "story": "3 à 5 phrases narratives immersives racontant le déroulé du tour",
  "survivors": [
    { "id": 1, "eau": 0-100, "nourriture": 0-100, "sante": 0-100, "mental": 0-100, "alive": true|false, "causeOfDeath": "optionnel", "trust": 0-100, "inventoryAdd": ["item"], "inventoryRemove": ["item"] }
  ],
  "island": { "reserveEau": n, "reserveNourriture": n, "bois": n, "medicaments": n, "moral": 0-100, "abriNiveau": 0-3, "feuActif": true|false, "tensionAB": 0-100 },
  "weather": { "kind": "Soleil|Nuageux|Pluie|Tempête|Canicule|Brouillard", "description": "phrase" },
  "sauvetage": 0-100,
  "tensionDelta": nombre signé (ex: +15 si conflit, -10 si coopération),
  "gameOver": false,
  "victory": false
}
Renvoie TOUS les survivants (10 max). Si sauvetage ≥ 100 → victory=true et gameOver=true.`
}

// ============================================================
//  CONSTRUCTION DU CONTEXTE
// ============================================================
function buildStateContext(s: GameState, actions: CharacterAction[]): string {
  const survLines = s.survivors
    .map(
      (sv) =>
        `[${sv.group}] #${sv.id} ${sv.name} (${sv.job}) — ${sv.alive ? "vivant" : "MORT"}: eau ${sv.eau}, nour ${sv.nourriture}, santé ${sv.sante}, mental ${sv.mental}, confiance ${sv.trust} | Inventaire: ${sv.inventory.join(", ") || "rien"}`,
    )
    .join("\n")

  const recentLog = s.log
    .slice(-8)
    .map((l) => `[J${l.day} ${l.phase}] ${l.text}`)
    .join("\n")

  const actionLines = actions
    .map((a) => {
      const craftInfo =
        a.craftAnswers.length > 0
          ? ` | Réponses craft: ${a.craftAnswers.join(" / ")}`
          : ""
      return `[Groupe ${a.group}] ${a.survivorName} : « ${a.description} »${craftInfo}`
    })
    .join("\n")

  return [
    `Jour ${s.day}, ${s.phase}. Météo: ${s.weather.kind} (${s.weather.description}).`,
    `Réserves communes — eau: ${s.island.reserveEau}, nourriture: ${s.island.reserveNourriture}, bois: ${s.island.bois}, médic: ${s.island.medicaments}, moral: ${s.island.moral}, abri: ${s.island.abriNiveau}/3, feu: ${s.island.feuActif ? "actif" : "éteint"}.`,
    `Tension A↔B: ${s.island.tensionAB}/100. Sauvetage: ${s.sauvetage}%.`,
    "",
    "SURVIVANTS:",
    survLines,
    "",
    "ÉVÉNEMENTS RÉCENTS:",
    recentLog,
    "",
    "ACTIONS DE CE TOUR:",
    actionLines,
    "",
    "Résous toutes ces actions ensemble de manière cohérente et impitoyable. Réponds en JSON.",
  ].join("\n")
}

function buildCraftContext(sv: { name: string; job: string; inventory: string[] }, action: string, state: GameState): string {
  return [
    `Personnage: ${sv.name} (${sv.job})`,
    `Inventaire: ${sv.inventory.join(", ") || "rien"}`,
    `Météo: ${state.weather.kind}`,
    `Réserves camp: eau ${state.island.reserveEau}, bois ${state.island.bois}`,
    ``,
    `Action déclarée: « ${action} »`,
    ``,
    `Pose 2 à 4 sous-questions de craft ultra-précises pour forcer le joueur à détailler sa méthode. Réponds en JSON.`,
  ].join("\n")
}

// ============================================================
//  EXTRACTION JSON ROBUSTE
// ============================================================
function extractJSON<T>(content: string): T | null {
  const start = content.indexOf("{")
  const end = content.lastIndexOf("}")
  if (start === -1 || end === -1 || end <= start) return null
  const slice = content.slice(start, end + 1)
  try {
    return JSON.parse(slice) as T
  } catch {
    try {
      return JSON.parse(slice.replace(/,\s*([}\]])/g, "$1")) as T
    } catch {
      return null
    }
  }
}

async function callAI(
  systemPrompt: string,
  userMessage: string,
  apiKey: string,
  model: string,
): Promise<string> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": typeof window !== "undefined" ? window.location.origin : "https://v0.app",
      "X-Title": "Ile Perdue v2 - Survie Hardcore",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.85,
      max_tokens: 1200,
      response_format: { type: "json_object" },
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => "")
    throw new Error(`OpenRouter ${res.status}: ${errText.slice(0, 200) || res.statusText}`)
  }

  const data = await res.json()
  return data?.choices?.[0]?.message?.content ?? ""
}

// ============================================================
//  API PUBLIQUE
// ============================================================

// Demande les sous-questions de craft pour une action complexe
export async function requestCraftQuestions(
  action: CharacterAction,
  state: GameState,
  apiKey: string,
  model: string,
): Promise<AICraftQuestion> {
  const sv = state.survivors.find((s) => s.id === action.survivorId)
  if (!sv) throw new Error("Survivant introuvable")

  const content = await callAI(
    buildCraftSystemPrompt(),
    buildCraftContext(sv, action.description, state),
    apiKey,
    model,
  )

  const parsed = extractJSON<AICraftQuestion>(content)
  if (!parsed || !parsed.questions?.length) {
    // Fallback : questions génériques
    return {
      needsCraft: true,
      questions: [
        "Quels matériaux précis utilises-tu ?",
        "Comment procèdes-tu étape par étape ?",
        "Quels risques anticipes-tu ?",
      ],
      contextNote: `${sv.name} s'apprête à agir…`,
    }
  }
  return parsed
}

// Résout un tour complet avec toutes les actions
export async function requestTurnResolution(
  state: GameState,
  actions: CharacterAction[],
  apiKey: string,
  model: string,
): Promise<AITurnResult> {
  const content = await callAI(
    buildResolutionSystemPrompt(),
    buildStateContext(state, actions),
    apiKey,
    model,
  )

  const parsed = extractJSON<AITurnResult>(content)
  if (!parsed || !parsed.story) {
    throw new Error("Réponse IA illisible (JSON manquant).")
  }
  return parsed
}

// Applique le résultat IA sur une copie de l'état
export function applyAITurn(
  state: GameState,
  actions: CharacterAction[],
  result: AITurnResult,
): GameState {
  const next = structuredClone(state) as GameState

  // Récit
  logLine(next, result.story, "neutral")

  // Survivants
  if (Array.isArray(result.survivors)) {
    for (const upd of result.survivors as AISurvivorUpdate[]) {
      const sv = next.survivors.find((x) => x.id === upd.id)
      if (!sv) continue
      if (typeof upd.eau === "number") sv.eau = clamp(upd.eau)
      if (typeof upd.nourriture === "number") sv.nourriture = clamp(upd.nourriture)
      if (typeof upd.sante === "number") sv.sante = clamp(upd.sante)
      if (typeof upd.mental === "number") sv.mental = clamp(upd.mental)
      if (typeof upd.trust === "number") sv.trust = clamp(upd.trust)
      if (upd.inventoryAdd) sv.inventory.push(...upd.inventoryAdd)
      if (upd.inventoryRemove) {
        sv.inventory = sv.inventory.filter((item) => !upd.inventoryRemove!.includes(item))
      }
      if (upd.alive === false && sv.alive) {
        sv.alive = false
        sv.sante = 0
        sv.causeOfDeath = upd.causeOfDeath || "circonstances inconnues"
        logLine(next, `💀 ${sv.name} (${sv.job}) est mort·e : ${sv.causeOfDeath}.`, "danger")
      }
    }
  }

  // Île
  if (result.island) {
    const i = result.island
    if (typeof i.reserveEau === "number") next.island.reserveEau = Math.max(0, i.reserveEau)
    if (typeof i.reserveNourriture === "number") next.island.reserveNourriture = Math.max(0, i.reserveNourriture)
    if (typeof i.bois === "number") next.island.bois = Math.max(0, i.bois)
    if (typeof i.medicaments === "number") next.island.medicaments = Math.max(0, i.medicaments)
    if (typeof i.moral === "number") next.island.moral = clamp(i.moral)
    if (typeof i.abriNiveau === "number") next.island.abriNiveau = clamp(i.abriNiveau, 0, 3)
    if (typeof i.feuActif === "boolean") next.island.feuActif = i.feuActif
    if (typeof i.tensionAB === "number") next.island.tensionAB = clamp(i.tensionAB)
  }

  // Tension delta
  if (typeof result.tensionDelta === "number") {
    next.island.tensionAB = clamp(next.island.tensionAB + result.tensionDelta)
  }

  // Météo
  if (result.weather?.kind) {
    next.weather = {
      kind: result.weather.kind,
      description: result.weather.description || next.weather.description,
    }
  }

  // Sauvetage
  if (typeof result.sauvetage === "number") {
    next.sauvetage = clamp(result.sauvetage)
  }

  // Fin de partie
  if (result.gameOver) {
    next.gameOver = true
    next.victory = !!result.victory
  }
  if (next.survivors.every((x) => !x.alive)) {
    next.gameOver = true
    next.victory = false
  }
  if (next.sauvetage >= 100) {
    next.gameOver = true
    next.victory = true
  }

  // Reset tour
  next.turnPhase = "waiting_a"
  next.actionsA = []
  next.actionsB = []
  next.activeCraftAction = null

  if (!next.gameOver) advancePhase(next)
  return next
}
