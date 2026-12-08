import { z } from 'zod'
import { getDb } from './db.ts'
import { clearMenuPlan } from './menuPlan.ts'
import { clearShoppingList } from './shopping.ts'

/**
 * Vidage automatique chaque semaine de la liste de courses et/ou du menu.
 * Les réglages se changent dans la page « Réglages » et sont gardés dans la base.
 * Par défaut : tous les jeudis à 18h, les deux sont vidés (heure du serveur : règle TZ dans Docker).
 */
export const ResetSettingsSchema = z.object({
  enabled: z.boolean(),
  /** 0 = lundi … 6 = dimanche, comme dans le reste de l'app. */
  day: z.number().int().min(0).max(6),
  hour: z.number().int().min(0).max(23),
  shopping: z.boolean(),
  menu: z.boolean(),
})
export type ResetSettings = z.infer<typeof ResetSettingsSchema>

export const DEFAULT_SETTINGS: ResetSettings = {
  enabled: true,
  day: 3,
  hour: 18,
  shopping: true,
  menu: true,
}

const STATE_KEY = 'last_auto_reset'
const SETTINGS_KEY = 'auto_reset_settings'
const CHECK_EVERY_MS = 60_000

function saveState(key: string, value: string) {
  getDb()
    .prepare(
      `INSERT INTO app_state (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    )
    .run(key, value)
}

/** Réglages enregistrés, ou ceux par défaut s'il n'y en a pas (ou s'ils sont abîmés). */
export function getResetSettings(): ResetSettings {
  const row = getDb()
    .prepare('SELECT value FROM app_state WHERE key = ?')
    .get(SETTINGS_KEY) as { value: string } | undefined
  if (!row) return DEFAULT_SETTINGS
  try {
    return ResetSettingsSchema.parse(JSON.parse(row.value))
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Enregistre les réglages (validés par Zod).
 * On note aussi « maintenant » comme dernier vidage : changer l'heure ne vide donc rien tout de suite.
 */
export function saveResetSettings(settings: ResetSettings): ResetSettings {
  const clean = ResetSettingsSchema.parse(settings)
  getDb().transaction(() => {
    saveState(SETTINGS_KEY, JSON.stringify(clean))
    saveState(STATE_KEY, new Date().toISOString())
  })()
  return clean
}

/** Prochain vidage prévu (null si désactivé ou si rien n'est à vider). */
export function nextResetTime(
  now: Date = new Date(),
  settings: ResetSettings = getResetSettings(),
): Date | null {
  if (!settings.enabled || !(settings.shopping || settings.menu)) return null
  const next = lastScheduledTime(now, settings)
  next.setDate(next.getDate() + 7)
  return next
}

/** Dernier moment prévu (jeudi 18h par défaut) qui est déjà passé. */
export function lastScheduledTime(now: Date, schedule: ResetSettings): Date {
  const target = new Date(now)
  target.setHours(schedule.hour, 0, 0, 0)
  // getDay() : 0 = dimanche ; on passe à 0 = lundi comme dans le reste de l'app
  const today = (now.getDay() + 6) % 7
  target.setDate(target.getDate() - ((today - schedule.day + 7) % 7))
  if (target > now) target.setDate(target.getDate() - 7)
  return target
}

/**
 * Vide la liste et le menu si un rendez-vous a été manqué depuis le dernier vidage.
 * Au tout premier lancement on note seulement la date, sans rien effacer.
 * Renvoie true si quelque chose a été vidé.
 */
export function resetIfDue(
  now: Date = new Date(),
  settings: ResetSettings = getResetSettings(),
): boolean {
  if (!settings.enabled || !(settings.shopping || settings.menu)) return false
  const db = getDb()
  const row = db
    .prepare('SELECT value FROM app_state WHERE key = ?')
    .get(STATE_KEY) as { value: string } | undefined

  if (!row) {
    saveState(STATE_KEY, now.toISOString())
    return false
  }

  if (new Date(row.value) >= lastScheduledTime(now, settings)) return false

  db.transaction(() => {
    if (settings.shopping) clearShoppingList()
    if (settings.menu) clearMenuPlan()
    saveState(STATE_KEY, now.toISOString())
  })()
  return true
}

let timer: NodeJS.Timeout | null = null

/** Lance la vérification toutes les minutes (une seule fois par processus). */
export function startAutoReset(): void {
  if (timer) return
  const check = () => {
    try {
      if (resetIfDue())
        console.log('Liste de courses et menu vidés (automatique).')
    } catch (error) {
      console.error('Vidage automatique impossible :', error)
    }
  }
  check()
  timer = setInterval(check, CHECK_EVERY_MS)
  timer.unref() // ne bloque pas l'arrêt du serveur
}
