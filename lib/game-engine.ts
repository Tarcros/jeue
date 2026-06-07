import type { GameState, LogEntry, GaugeKey, CharacterAction } from "./game-types"
import {
  rng, pick, clamp, rollWeather,
  livingSurvivors, adjustAll, adjustOne, bySkill,
} from "./game-data"

// ============================================================
//  JOURNAL
// ============================================================
export function logLine(
  s: GameState,
  text: string,
  tone: LogEntry["tone"] = "neutral",
  group?: "A" | "B",
): void {
  s.log.push({ day: s.day, phase: s.phase, text, tone, group })
  if (s.log.length > 150) s.log.splice(0, s.log.length - 150)
}

// ============================================================
//  TEMPS
// ============================================================
const PHASES: GameState["phase"][] = ["Matin", "Après-midi", "Nuit"]

export function advancePhase(s: GameState): void {
  const idx = PHASES.indexOf(s.phase)
  if (idx === PHASES.length - 1) {
    s.day += 1
    s.phase = "Matin"
    s.weather = rollWeather(s.weather.kind)
    logLine(s, `— Jour ${s.day}. ${s.weather.kind}. ${s.weather.description}`, "system")
  } else {
    s.phase = PHASES[idx + 1]
  }
  s.turn += 1
}

// ============================================================
//  MÉTABOLISME
// ============================================================
export function metabolism(s: GameState): void {
  const w = s.weather.kind
  const living = livingSurvivors(s)

  for (const sv of living) {
    let eauLoss = rng(4, 8)
    let nourLoss = rng(3, 6)
    let mentalLoss = rng(1, 3)

    if (w === "Canicule") eauLoss += 5
    if (w === "Tempête") mentalLoss += 3
    if (w === "Pluie") mentalLoss += 1
    if (!s.island.feuActif && s.phase === "Nuit") mentalLoss += 2
    // Tension inter-groupes impacte le mental
    if (s.island.tensionAB > 60) mentalLoss += 2

    adjustOne(sv, "eau", -eauLoss)
    adjustOne(sv, "nourriture", -nourLoss)
    adjustOne(sv, "mental", -mentalLoss)

    // Distribution des réserves communes
    if (sv.eau < 40 && s.island.reserveEau > 0) {
      const give = Math.min(15, s.island.reserveEau)
      adjustOne(sv, "eau", give)
      s.island.reserveEau -= give
    }
    if (sv.nourriture < 40 && s.island.reserveNourriture > 0) {
      const give = Math.min(12, s.island.reserveNourriture)
      adjustOne(sv, "nourriture", give)
      s.island.reserveNourriture -= give
    }

    if (sv.eau <= 0) adjustOne(sv, "sante", -rng(12, 20))
    else if (sv.eau < 15) adjustOne(sv, "sante", -rng(4, 8))
    if (sv.nourriture <= 0) adjustOne(sv, "sante", -rng(8, 14))
    else if (sv.nourriture < 15) adjustOne(sv, "sante", -rng(2, 6))
    if (sv.mental <= 0) adjustOne(sv, "sante", -rng(3, 7))

    if (sv.sante < 60 && sv.eau > 30 && sv.nourriture > 30) {
      adjustOne(sv, "sante", rng(1, 4))
    }
  }

  resolveDeaths(s)
  checkEndStates(s)
}

function resolveDeaths(s: GameState): void {
  for (const sv of s.survivors) {
    if (sv.alive && sv.sante <= 0) {
      sv.alive = false
      sv.sante = 0
      const cause =
        sv.eau <= 0 ? "déshydratation"
        : sv.nourriture <= 0 ? "famine"
        : sv.mental <= 0 ? "détresse psychologique"
        : "blessures"
      sv.causeOfDeath = cause
      s.island.moral = clamp(s.island.moral - 12)
      logLine(s, `💀 ${sv.name} (${sv.job}, Groupe ${sv.group}) est mort·e de ${cause}.`, "danger")
      adjustAll(s, "mental", -6)
      // La mort d'un membre impacte la confiance envers l'autre groupe si suspicion
      if (s.island.tensionAB > 50) {
        s.island.tensionAB = clamp(s.island.tensionAB + 8)
        logLine(s, `⚡ Le Groupe ${sv.group === "A" ? "B" : "A"} est regardé avec suspicion après la mort de ${sv.name}.`, "tension")
      }
    }
  }
}

function checkEndStates(s: GameState): void {
  const living = livingSurvivors(s)
  if (living.length === 0) {
    s.gameOver = true
    logLine(s, "Le silence retombe sur l'île. Plus personne ne respire. La mer a eu le dernier mot.", "danger")
    return
  }
  if (s.sauvetage >= 100) {
    s.gameOver = true
    s.victory = true
    logLine(s, `🚁 UN HÉLICOPTÈRE FEND LE CIEL ! Les ${living.length} survivants sont sauvés après ${s.day} jours d'enfer.`, "good")
  }
}

// ============================================================
//  RÉSOLUTION LOCALE D'UNE ACTION (mode sans IA)
// ============================================================
export function resolveActionLocal(
  state: GameState,
  action: CharacterAction,
): string {
  const sv = state.survivors.find((s) => s.id === action.survivorId)
  if (!sv || !sv.alive) return `${action.survivorName} ne peut pas agir.`

  const text = action.description.toLowerCase()

  // --- Eau ---
  if (text.match(/eau|boire|puit|rivière|source|rosée|bassin/)) {
    const got = (state.weather.kind === "Pluie" ? 14 : 6) + rng(2, 9)
    state.island.reserveEau = Math.min(999, state.island.reserveEau + got)
    adjustOne(sv, "eau", 8)
    return `${sv.name} rapporte ${got} unités d'eau au camp.`
  }

  // --- Pêche ---
  if (text.match(/pêche|peche|poisson|filet|lance|hameçon/)) {
    const skilled = sv.job === "Pêcheur" || sv.job === "Plongeuse"
    const got = skilled ? rng(10, 22) : rng(3, 10)
    state.island.reserveNourriture = Math.min(999, state.island.reserveNourriture + got)
    if (!skilled && Math.random() < 0.2) {
      adjustOne(sv, "sante", -rng(5, 12))
      return `${sv.name} tente de pêcher sans expérience. Résultat médiocre (+${got} rations) et blessure légère.`
    }
    return `${sv.name} revient avec ${got} rations de poisson.`
  }

  // --- Chasse ---
  if (text.match(/chasse|chasser|gibier|piège|animal|flèche/)) {
    const hunter = sv.job === "Chasseur" || sv.job === "Ex-militaire"
    if (hunter && Math.random() < 0.6) {
      const got = rng(12, 24)
      state.island.reserveNourriture = Math.min(999, state.island.reserveNourriture + got)
      sv.inventory = sv.inventory.filter(i => !i.includes("flèche"))
      return `${sv.name} revient avec une proie. +${got} rations de viande.`
    }
    if (Math.random() < 0.25) adjustOne(sv, "sante", -rng(8, 18))
    return `${sv.name} rentre bredouille. La jungle n'a rien livré cette fois.`
  }

  // --- Feu ---
  if (text.match(/feu|flamme|allumer|rallumer|braise|feux/)) {
    if (state.island.bois < 3) return `${sv.name} n'a pas assez de bois pour faire du feu.`
    state.island.bois -= 3
    state.island.feuActif = true
    adjustAll(state, "mental", 4)
    if (sv.job === "Ex-militaire") {
      return `${sv.name} rallume le feu en quelques minutes avec une technique militaire. Le camp respire.`
    }
    return `${sv.name} parvient à ranimer le feu après effort. Chaleur et lumière revenues.`
  }

  // --- Bois ---
  if (text.match(/bois|couper|arbre|branche|forêt/)) {
    const got = (sv.job === "Charpentier" ? rng(10, 16) : rng(5, 10))
    state.island.bois = Math.min(999, state.island.bois + got)
    if (Math.random() < 0.12) adjustOne(sv, "sante", -rng(4, 10))
    return `${sv.name} rapporte ${got} unités de bois.`
  }

  // --- Abri ---
  if (text.match(/abri|cabane|construire|renforcer|tente/)) {
    if (state.island.bois < 6) return `${sv.name} : pas assez de bois (6 min).`
    state.island.bois -= 6
    const eng = ["Ingénieur", "Charpentier"].includes(sv.job)
    if (state.island.abriNiveau < 3 && (eng || Math.random() < 0.5)) {
      state.island.abriNiveau++
    }
    adjustAll(state, "mental", 3)
    return `${sv.name} travaille sur l'abri. Niveau ${state.island.abriNiveau}/3.`
  }

  // --- Soins ---
  if (text.match(/soigner|soin|médic|blessé|malade|panser|infirm/)) {
    const targets = livingSurvivors(state)
      .filter((x) => x.sante < 75)
      .sort((a, b) => a.sante - b.sante)
      .slice(0, 2)
    if (!targets.length) return `${sv.name} : tout le monde est en assez bonne santé.`
    const medic = ["Médecin", "Infirmière"].includes(sv.job)
    let used = 0
    for (const t of targets) {
      const base = medic ? rng(14, 26) : rng(4, 10)
      const med = state.island.medicaments > 0 ? (state.island.medicaments--, used++, 8) : 0
      adjustOne(t, "sante", base + med)
      adjustOne(t, "mental", 3)
    }
    return `${sv.name} soigne ${targets.map((t) => t.name).join(" et ")}.${used ? ` (${used} médicament(s) utilisé(s))` : ""}`
  }

  // --- Explorer ---
  if (text.match(/explorer|île|jungle|découvrir|chercher|inspecter/)) {
    const roll = Math.random()
    if (roll < 0.3) {
      const eau = rng(8, 18), nour = rng(6, 14)
      state.island.reserveEau += eau
      state.island.reserveNourriture += nour
      return `${sv.name} découvre une source et des fruits. +${eau} eau, +${nour} nourriture.`
    } else if (roll < 0.5) {
      state.island.medicaments += rng(1, 4)
      return `${sv.name} trouve une épave avec une trousse de secours.`
    } else if (roll < 0.65) {
      state.sauvetage = clamp(state.sauvetage + rng(5, 12))
      return `${sv.name} trouve un point d'émission idéal. Sauvetage: ${state.sauvetage}%.`
    } else if (roll < 0.85) {
      return `${sv.name} rentre bredouille après des heures dans la jungle.`
    } else {
      adjustOne(sv, "sante", -rng(10, 22))
      return `${sv.name} chute d'une falaise et se blesse gravement.`
    }
  }

  // --- Signal ---
  if (text.match(/signal|sos|secours|sauvetage|radio|fusée|détresse/)) {
    const tech = ["Ingénieur", "Électricienne"].includes(sv.job)
    const prog = tech ? rng(10, 20) : rng(4, 10)
    state.sauvetage = clamp(state.sauvetage + prog)
    return `${sv.name} travaille sur le signal. Sauvetage: ${state.sauvetage}%.`
  }

  // --- Repos ---
  if (text.match(/repos|reposer|dormir|pause|souffler|méditer/)) {
    adjustOne(sv, "mental", rng(6, 12))
    adjustOne(sv, "sante", rng(2, 5))
    return `${sv.name} se repose. Mental et santé récupèrent.`
  }

  // --- Moral / contact inter-groupe ---
  if (text.match(/parler|discuter|groupe|contact|alliance|motiver|aider|coopérer/)) {
    const otherGroup = sv.group === "A" ? "B" : "A"
    state.island.tensionAB = clamp(state.island.tensionAB - 8)
    adjustAll(state, "mental", 4)
    sv.trust = clamp(sv.trust + 10)
    logLine(state, `🤝 Dialogue inter-groupes initié par ${sv.name}. Tension: ${state.island.tensionAB}/100`, "tension")
    return `${sv.name} prend contact avec le Groupe ${otherGroup}. La tension baisse un peu.`
  }

  // Action non reconnue
  adjustOne(sv, "mental", -1)
  return `${sv.name} tente quelque chose mais sans résultat clair.`
}

// ============================================================
//  RÉSOLUTION D'UN TOUR COMPLET (mode local sans IA)
// ============================================================
export function resolveLocalTurn(state: GameState): GameState {
  const next = structuredClone(state) as GameState
  const allActions = [...next.actionsA, ...next.actionsB]

  // Résoudre chaque action
  for (const action of allActions) {
    if (next.gameOver) break
    const result = resolveActionLocal(next, action)
    logLine(next, `[${action.group}] ${action.survivorName}: ${result}`, "neutral", action.group as "A" | "B")
  }

  // Effets croisés : si un groupe a épuisé l'eau, l'autre en souffre
  if (next.island.reserveEau < 5) {
    adjustAll(next, "eau", -8)
    logLine(next, "⚠️ Les réserves d'eau sont presque épuisées. Tout le camp souffre.", "bad")
  }

  // Tension inter-groupes : si > 70, risque de conflit
  if (next.island.tensionAB > 70 && Math.random() < 0.4) {
    const grpA = livingSurvivors(next).filter(s => s.group === "A")
    const grpB = livingSurvivors(next).filter(s => s.group === "B")
    if (grpA.length && grpB.length) {
      const victimA = pick(grpA), victimB = pick(grpB)
      adjustOne(victimA, "sante", -rng(5, 15))
      adjustOne(victimB, "sante", -rng(5, 15))
      adjustOne(victimA, "mental", -10)
      adjustOne(victimB, "mental", -10)
      logLine(next, `⚡ CONFLIT : ${victimA.name} (A) et ${victimB.name} (B) s'affrontent violemment. Les deux sont blessés.`, "tension")
    }
  }

  metabolism(next)

  // Reset pour le prochain tour
  next.turnPhase = "waiting_a"
  next.actionsA = []
  next.actionsB = []
  next.activeCraftAction = null

  if (!next.gameOver) advancePhase(next)
  return next
}
