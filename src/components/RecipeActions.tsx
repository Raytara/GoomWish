import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ui } from '#/components/ui'
import { deleteRecipeFn } from '#/server/api'

type RecipeInfo = { id: number; title: string }

/**
 * Menu affiché après un appui long sur une recette (ou un clic sur « ⋯ »).
 * « Supprimer » supprime tout de suite, sans deuxième confirmation.
 */
export function RecipeActions({
  recipe,
  onClose,
  onDeleted,
}: {
  recipe: RecipeInfo
  onClose: () => void
  onDeleted: () => void | Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Échap ferme le menu (sauf pendant la suppression).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function remove() {
    setBusy(true)
    setError('')
    try {
      await deleteRecipeFn({ data: { id: recipe.id } })
      await onDeleted()
    } catch {
      setError('Le serveur ne répond pas. Réessaie dans un instant.')
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Fermer le menu"
        onClick={onClose}
        disabled={busy}
        className="fixed inset-0 z-[60] cursor-default bg-black/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-actions-title"
        className="fixed inset-x-0 bottom-0 z-[70] flex flex-col gap-3 rounded-t-[28px] bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl tablet:top-1/2 tablet:right-auto tablet:bottom-auto tablet:left-1/2 tablet:w-[calc(100%-2rem)] tablet:max-w-105 tablet:-translate-x-1/2 tablet:-translate-y-1/2 tablet:rounded-[28px] tablet:p-6"
      >
        <h2
          id="recipe-actions-title"
          className="font-display text-xl leading-snug"
        >
          {recipe.title}
        </h2>
        <p className="text-sm font-semibold text-muted">Que veux-tu faire ?</p>
        {error && (
          <p role="alert" className={ui.bannerErr}>
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => void remove()}
          disabled={busy}
          className={`${ui.btnDanger} ${ui.btnLg}`}
        >
          <Trash2 className="size-5" aria-hidden />
          {busy ? 'Suppression…' : 'Supprimer la recette'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          autoFocus
          className={ui.btnGhost}
        >
          Annuler
        </button>
      </div>
    </>
  )
}
