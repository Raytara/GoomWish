import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDb, initDb } from './db'
import {
  DEFAULT_SETTINGS,
  getResetSettings,
  lastScheduledTime,
  nextResetTime,
  resetIfDue,
  saveResetSettings,
} from './autoReset'
import { clearMenuPlan, getMenuPlan, setMenuSlot } from './menuPlan'
import { addExtraItem, getShoppingList } from './shopping'

const schedule = DEFAULT_SETTINGS // jeudi 18h, courses et menu

beforeEach(() => {
  initDb(':memory:')
})
afterEach(() => {
  closeDb()
})

describe('lastScheduledTime', () => {
  it('renvoie le jeudi précédent avant 18h', () => {
    // jeudi 29 octobre 2026, 10h → jeudi 22 octobre 18h
    const t = lastScheduledTime(new Date(2026, 9, 29, 10), schedule)
    expect(t).toEqual(new Date(2026, 9, 22, 18))
  })
  it('renvoie le jour même après 18h', () => {
    const t = lastScheduledTime(new Date(2026, 9, 29, 18, 30), schedule)
    expect(t).toEqual(new Date(2026, 9, 29, 18))
  })
  it('fonctionne un dimanche', () => {
    const t = lastScheduledTime(new Date(2026, 10, 1, 9), schedule)
    expect(t).toEqual(new Date(2026, 9, 29, 18))
  })
})

describe('réglages', () => {
  it('jeudi 18h par défaut, puis enregistrés', () => {
    expect(getResetSettings()).toEqual(DEFAULT_SETTINGS)
    saveResetSettings({ ...DEFAULT_SETTINGS, day: 0, hour: 8 })
    expect(getResetSettings()).toMatchObject({ day: 0, hour: 8 })
  })
  it('refuse des valeurs invalides', () => {
    expect(() => saveResetSettings({ ...DEFAULT_SETTINGS, hour: 25 })).toThrow()
    expect(() => saveResetSettings({ ...DEFAULT_SETTINGS, day: 7 })).toThrow()
  })
  it('donne le prochain vidage', () => {
    const next = nextResetTime(new Date(2026, 9, 29, 19), schedule)
    expect(next).toEqual(new Date(2026, 10, 5, 18))
    expect(
      nextResetTime(new Date(), { ...schedule, enabled: false }),
    ).toBeNull()
  })
  it("n'efface rien juste après un changement de réglages", () => {
    resetIfDue(new Date(2026, 9, 1), schedule)
    addExtraItem('lait')
    saveResetSettings({ ...DEFAULT_SETTINGS, hour: 0 })
    expect(resetIfDue(new Date(), getResetSettings())).toBe(false)
    expect(getShoppingList().items).toHaveLength(1)
  })
})

describe('resetIfDue', () => {
  const fill = () => {
    addExtraItem('lait')
    setMenuSlot(0, 'midi', { label: 'Pâtes' })
  }

  it('ne vide rien au premier lancement', () => {
    fill()
    expect(resetIfDue(new Date(2026, 9, 29, 19), schedule)).toBe(false)
    expect(getShoppingList().items).toHaveLength(1)
  })

  it('vide après le jeudi 18h, une seule fois', () => {
    resetIfDue(new Date(2026, 9, 29, 12), schedule) // note la date
    fill()
    expect(resetIfDue(new Date(2026, 9, 29, 17, 59), schedule)).toBe(false)
    expect(resetIfDue(new Date(2026, 9, 29, 18, 1), schedule)).toBe(true)
    expect(getShoppingList().items).toHaveLength(0)
    expect(getMenuPlan()).toHaveLength(0)

    fill()
    expect(resetIfDue(new Date(2026, 9, 30, 9), schedule)).toBe(false)
    expect(getMenuPlan()).toHaveLength(1)
  })

  it("rattrape un jeudi manqué si l'app était éteinte", () => {
    resetIfDue(new Date(2026, 9, 22, 12), schedule)
    fill()
    expect(resetIfDue(new Date(2026, 9, 31, 9), schedule)).toBe(true)
    clearMenuPlan()
  })

  it('ne vide que ce qui est choisi', () => {
    const onlyMenu = { ...schedule, shopping: false }
    resetIfDue(new Date(2026, 9, 22, 12), onlyMenu)
    fill()
    expect(resetIfDue(new Date(2026, 9, 29, 19), onlyMenu)).toBe(true)
    expect(getShoppingList().items).toHaveLength(1)
    expect(getMenuPlan()).toHaveLength(0)
  })

  it('ne fait rien si désactivé', () => {
    expect(resetIfDue(new Date(), { ...schedule, enabled: false })).toBe(false)
  })
})
