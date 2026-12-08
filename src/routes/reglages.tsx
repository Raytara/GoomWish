import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { Check, Clock } from 'lucide-react'
import { ui } from '#/components/ui'
import { getSettingsFn, saveSettingsFn } from '#/server/api'
import type { ResetSettings } from '#/server/autoReset'

export const Route = createFileRoute('/reglages')({
  loader: () => getSettingsFn(),
  component: SettingsPage,
})

// Numéros : 0 = lundi … 6 = dimanche
const DAYS = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
]
const HOURS = Array.from({ length: 24 }, (_, h) => h)

function SettingsPage() {
  const { settings: saved, next } = Route.useLoaderData()
  const router = useRouter()
  const [form, setForm] = useState<ResetSettings>(saved)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  )

  const changed = JSON.stringify(form) !== JSON.stringify(saved)

  function update(patch: Partial<ResetSettings>) {
    setForm({ ...form, ...patch })
    setMessage(null)
  }

  async function save() {
    setSaving(true)
    try {
      await saveSettingsFn({ data: form })
      await router.invalidate()
      setMessage({ ok: true, text: 'Réglages enregistrés.' })
    } catch {
      setMessage({ ok: false, text: "Impossible d'enregistrer les réglages." })
    } finally {
      setSaving(false)
    }
  }

  const nothingToClear = !form.shopping && !form.menu

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-28 tablet:px-8 tablet:pb-8">
      <header className="flex min-h-16 items-center">
        <h1 className="font-display text-2xl font-bold">Réglages</h1>
      </header>

      <section className="rounded-3xl border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">Vidage automatique</h2>
        <p className="mt-1 text-sm text-muted">
          Remet à zéro la liste de courses et/ou le menu chaque semaine.
        </p>

        <label className="mt-4 flex min-h-12 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-[var(--color-accent)]"
            checked={form.enabled}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
          Activer le vidage automatique
        </label>

        <fieldset
          disabled={!form.enabled}
          className="mt-4 space-y-4 disabled:opacity-50"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="reset-day" className={ui.label}>
                Jour
              </label>
              <select
                id="reset-day"
                className={ui.input}
                value={form.day}
                onChange={(e) => update({ day: Number(e.target.value) })}
              >
                {DAYS.map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reset-hour" className={ui.label}>
                Heure
              </label>
              <select
                id="reset-hour"
                className={ui.input}
                value={form.hour}
                onChange={(e) => update({ hour: Number(e.target.value) })}
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}h
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className={ui.label}>À vider</p>
            <label className="flex min-h-12 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                className="size-5 accent-[var(--color-accent)]"
                checked={form.shopping}
                onChange={(e) => update({ shopping: e.target.checked })}
              />
              La liste de courses
            </label>
            <label className="flex min-h-12 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                className="size-5 accent-[var(--color-accent)]"
                checked={form.menu}
                onChange={(e) => update({ menu: e.target.checked })}
              />
              Le menu de la semaine
            </label>
          </div>
        </fieldset>

        {saved.enabled && next && (
          <p className={`${ui.bannerInfo} mt-4`}>
            <Clock className="size-5 shrink-0" aria-hidden />
            Prochain vidage :{' '}
            {new Date(next).toLocaleString('fr-FR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        )}

        {form.enabled && nothingToClear && (
          <p className={`${ui.bannerErr} mt-4`}>
            Coche au moins un des deux à vider.
          </p>
        )}
        {message && (
          <p className={`${message.ok ? ui.bannerOk : ui.bannerErr} mt-4`}>
            {message.ok && <Check className="size-5 shrink-0" aria-hidden />}
            {message.text}
          </p>
        )}

        <button
          type="button"
          className={`${ui.btnPrimary} mt-5 w-full`}
          disabled={!changed || saving}
          onClick={save}
        >
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </section>
    </main>
  )
}
