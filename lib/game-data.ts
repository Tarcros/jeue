import type {
  GameState,
  Survivor,
  Weather,
  WeatherKind,
  GaugeKey,
} from "./game-types"

// ---------- Utilitaires aléatoires ----------
export function rng(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}
export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}
export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n))
}

// ---------- Météo ----------
const WEATHERS: Record<WeatherKind, string> = {
  Soleil: "Ciel dégagé. Idéal pour sécher le poisson et collecter l'eau.",
  Nuageux: "Couverture nuageuse. Conditions stables mais peu de soleil.",
  Pluie: "Pluie battante. Les réserves d'eau montent, le moral baisse.",
  Tempête: "Tempête violente. L'abri est menacé, sortir est dangereux.",
  Canicule: "Chaleur écrasante. La soif épuise tout le monde.",
  Brouillard: "Brouillard épais. Visibilité nulle, le repérage est risqué.",
}

export function rollWeather(prev?: WeatherKind): Weather {
  const kinds = Object.keys(WEATHERS) as WeatherKind[]
  let kind = pick(kinds)
  if (prev && Math.random() < 0.35) kind = prev
  return { kind, description: WEATHERS[kind] }
}

// ---------- Survivants ----------
// Groupe A : 5 personnes avec métiers orientés survie/soin
const GROUP_A_DATA = [
  { name: "Léa",    job: "Médecin",       inventory: ["stéthoscope", "carnet médical"] },
  { name: "Marc",   job: "Pêcheur",       inventory: ["couteau de pêche", "ligne de nylon"] },
  { name: "Sofia",  job: "Botaniste",     inventory: ["loupe", "carnet de plantes"] },
  { name: "Yanis",  job: "Ex-militaire",  inventory: ["briquet", "couteau tactique"] },
  { name: "Camille",job: "Cuisinière",    inventory: ["couteau de cuisine", "casserole"] },
]

// Groupe B : 5 personnes avec métiers orientés construction/technique
const GROUP_B_DATA = [
  { name: "Diego",  job: "Ingénieur",     inventory: ["plan mental", "multi-outil"] },
  { name: "Nora",   job: "Infirmière",    inventory: ["trousse de secours", "bandages"] },
  { name: "Tom",    job: "Charpentier",   inventory: ["hache légère", "corde"] },
  { name: "Inès",   job: "Électricienne", inventory: ["câble", "tournevis"] },
  { name: "Hugo",   job: "Chasseur",      inventory: ["arc rudimentaire", "3 flèches"] },
]

function makeSurvivor(
  id: number,
  data: { name: string; job: string; inventory: string[] },
  group: "A" | "B",
): Survivor {
  return {
    id,
    name: data.name,
    job: data.job,
    group,
    eau: rng(60, 85),
    nourriture: rng(55, 80),
    sante: rng(70, 95),
    mental: rng(60, 90),
    alive: true,
    inventory: [...data.inventory],
    trust: 70,
  }
}

// ---------- Création de la partie ----------
export function createGame(): GameState {
  const survivors: Survivor[] = [
    ...GROUP_A_DATA.map((d, i) => makeSurvivor(i + 1, d, "A")),
    ...GROUP_B_DATA.map((d, i) => makeSurvivor(i + 6, d, "B")),
  ]

  return {
    day: 1,
    phase: "Matin",
    weather: rollWeather(),
    survivors,
    island: {
      reserveEau: 30,
      reserveNourriture: 25,
      bois: 15,
      medicaments: 6,
      moral: 70,
      abriNiveau: 1,
      feuActif: true,
      tensionAB: 10,
    },
    log: [
      {
        day: 1,
        phase: "Matin",
        tone: "system",
        text: "Le ferry a coulé cette nuit. Dix rescapés s'échouent sur une île inconnue. Naturellement, deux groupes se forment. Le Groupe A (Léa, Marc, Sofia, Yanis, Camille) s'installe à l'est. Le Groupe B (Diego, Nora, Tom, Inès, Hugo) à l'ouest. La méfiance est déjà dans les regards.",
      },
    ],
    gameOver: false,
    victory: false,
    sauvetage: 0,
    turn: 0,
    turnPhase: "waiting_a",
    actionsA: [],
    actionsB: [],
    activeCraftAction: null,
  }
}

// ---------- Helpers ----------
export function livingSurvivors(s: GameState): Survivor[] {
  return s.survivors.filter((x) => x.alive)
}

export function livingGroup(s: GameState, group: "A" | "B"): Survivor[] {
  return s.survivors.filter((x) => x.alive && x.group === group)
}

export function adjustAll(s: GameState, key: GaugeKey, delta: number, group?: "A" | "B"): void {
  for (const sv of s.survivors) {
    if (sv.alive && (!group || sv.group === group)) {
      sv[key] = clamp(sv[key] + delta)
    }
  }
}

export function adjustOne(sv: Survivor, key: GaugeKey, delta: number): void {
  if (sv.alive) sv[key] = clamp(sv[key] + delta)
}

export function bySkill(s: GameState, jobs: string[], group?: "A" | "B"): Survivor[] {
  return livingSurvivors(s).filter(
    (sv) => jobs.includes(sv.job) && (!group || sv.group === group),
  )
}

export function getTensionLabel(tension: number): string {
  if (tension < 20) return "Coopération"
  if (tension < 40) return "Froide"
  if (tension < 60) return "Tendue"
  if (tension < 80) return "Hostile"
  return "Conflit ouvert"
}
