// Types centraux — version 2.0 (2 groupes, craft interactif)

export type GaugeKey = "eau" | "nourriture" | "sante" | "mental"

export interface Survivor {
  id: number
  name: string
  job: string
  group: "A" | "B"          // NEW : groupe du survivant
  eau: number
  nourriture: number
  sante: number
  mental: number
  alive: boolean
  causeOfDeath?: string
  // inventaire personnel
  inventory: string[]
  // confiance envers l'autre groupe (0-100)
  trust: number
}

export type WeatherKind = "Soleil" | "Nuageux" | "Pluie" | "Tempête" | "Canicule" | "Brouillard"

export interface Weather {
  kind: WeatherKind
  description: string
}

export interface IslandStats {
  reserveEau: number
  reserveNourriture: number
  bois: number
  medicaments: number
  moral: number
  abriNiveau: number
  feuActif: boolean
  // tension inter-groupes 0-100 (0=coopération totale, 100=conflit ouvert)
  tensionAB: number
}

export interface Choice {
  id: string
  label: string
  hint?: string
  apply: (state: GameState) => string
}

// Phase du jeu dans un tour à 2 groupes
export type TurnPhase =
  | "waiting_a"        // groupe A doit programmer ses 5 actions
  | "waiting_b"        // groupe B doit programmer ses 5 actions
  | "craft_dialog"     // l'IA pose des sous-questions de craft
  | "resolving"        // calcul en cours
  | "resolved"         // tour terminé, on peut passer au suivant

export interface CharacterAction {
  survivorId: number
  survivorName: string
  group: "A" | "B"
  description: string           // ce que le joueur a écrit
  craftAnswers: string[]        // réponses aux sous-questions IA
  pendingCraftQuestions: string[] // questions en attente de réponse
  craftDone: boolean
}

export interface GameState {
  day: number
  phase: "Matin" | "Après-midi" | "Nuit"
  weather: Weather
  survivors: Survivor[]
  island: IslandStats
  log: LogEntry[]
  gameOver: boolean
  victory: boolean
  sauvetage: number
  turn: number
  // NEW : actions planifiées pour ce tour
  turnPhase: TurnPhase
  actionsA: CharacterAction[]   // 5 actions groupe A
  actionsB: CharacterAction[]   // 5 actions groupe B
  // sous-dialogue craft actif
  activeCraftAction: CharacterAction | null
}

export interface LogEntry {
  day: number
  phase: string
  text: string
  tone: "neutral" | "good" | "bad" | "danger" | "system" | "craft" | "tension"
  group?: "A" | "B"            // optionnel : qui parle
}

// ============================================================
//  MODE IA (OpenRouter)
// ============================================================
export interface AISettings {
  apiKey: string
  model: string
  enabled: boolean
}

export const DEFAULT_MODEL = "meta-llama/llama-3-8b-instruct:free"

export interface PlayerAction {
  player: 1 | 2
  text: string
}

export interface AISurvivorUpdate {
  id: number
  eau?: number
  nourriture?: number
  sante?: number
  mental?: number
  alive?: boolean
  causeOfDeath?: string
  trust?: number
  inventoryAdd?: string[]
  inventoryRemove?: string[]
}

// Réponse IA standard (résolution de tour)
export interface AITurnResult {
  story: string
  survivors: AISurvivorUpdate[]
  island?: Partial<IslandStats>
  weather?: { kind: WeatherKind; description?: string }
  sauvetage?: number
  choices?: string[]
  gameOver?: boolean
  victory?: boolean
  tensionDelta?: number       // variation tension AB
}

// Réponse IA quand elle pose des sous-questions de craft
export interface AICraftQuestion {
  needsCraft: true
  questions: string[]         // 2-4 questions hyper précises
  contextNote?: string        // note narrative ("Les mains de Marc tremblent…")
}

// Réponse IA après résolution d'une action craftée
export interface AICraftResult {
  needsCraft: false
  outcome: string             // récit de la résolution
  survivorUpdate: AISurvivorUpdate
  islandDelta?: Partial<IslandStats>
  inventoryChanges?: { add?: string[]; remove?: string[] }
}
