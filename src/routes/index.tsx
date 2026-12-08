import { useEffect, useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { BookOpen, Clock, Heart, MoreVertical, Users } from 'lucide-react'
import { RecipeActions } from '#/components/RecipeActions'
import ThemeToggle from '#/components/ThemeToggle'
import { ui } from '#/components/ui'
import { useLongPress } from '#/lib/useLongPress'
import { listRecipesFn } from '#/server/api'

export const Route = createFileRoute('/')({
  loader: () => listRecipesFn(),
  component: App,
})

function App() {
  const recipes = Route.useLoaderData()
  const router = useRouter()

  // Recette dont le menu d'actions est ouvert (appui long ou bouton « ⋯ »).
  const [actionsFor, setActionsFor] = useState<{
    id: number
    title: string
  } | null>(null)
  const [toast, setToast] = useState('')

  // Le message de confirmation disparaît seul.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <main className="min-h-dvh p-4 pb-28 tablet:p-8">
      <header className="flex items-center gap-2">
        <div className="flex-1">
          <p className="text-sm font-semibold text-muted">GoomY perso</p>
          <h1 className="font-display text-3xl leading-tight">Mes recettes</h1>
        </div>
        <ThemeToggle />
      </header>

      {recipes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
          <div className="grid size-22 place-items-center rounded-full bg-accent-soft text-accent-text">
            <BookOpen className="size-10" aria-hidden />
          </div>
          <h2 className="font-display text-xl">Bienvenue dans ton carnet</h2>
          <p className="max-w-[30ch] text-muted">
            Colle un lien de vidéo ou une légende pour créer ta première
            recette.
          </p>
          <Link to="/importLink" className={`${ui.btnPrimary} ${ui.btnLg}`}>
            Importer une recette
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 tablet:grid-cols-2">
          {recipes.map(({ id, recipe, favorite }) => (
            <RecipeCard
              key={id}
              id={id}
              title={recipe.title}
              favorite={favorite}
              minutes={(recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)}
              servings={recipe.servings}
              onActions={() => setActionsFor({ id, title: recipe.title })}
            />
          ))}
        </ul>
      )}

      {actionsFor && (
        <RecipeActions
          recipe={actionsFor}
          onClose={() => setActionsFor(null)}
          onDeleted={async () => {
            setActionsFor(null)
            setToast('Recette supprimée')
            await router.invalidate()
          }}
        />
      )}

      {toast && (
        <p
          role="status"
          className="fixed bottom-24 left-1/2 z-[60] w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-ink px-4 py-3 font-semibold text-bg shadow-lg tablet:bottom-6"
        >
          {toast}
        </p>
      )}
    </main>
  )
}

function RecipeCard({
  id,
  title,
  favorite,
  minutes,
  servings,
  onActions,
}: {
  id: number
  title: string
  favorite: boolean
  minutes: number
  servings: number
  onActions: () => void
}) {
  // L'appui long (ou le clic droit) ouvre le menu d'actions.
  const longPress = useLongPress(onActions)

  return (
    <li
      {...longPress}
      className="flex items-start rounded-2xl border border-line bg-surface transition-colors select-none [-webkit-touch-callout:none] hover:bg-accent-soft"
    >
      <Link
        to="/recettes/$recipeId"
        params={{ recipeId: String(id) }}
        className="min-w-0 flex-1 p-4"
      >
        <span className="flex items-start gap-2">
          <span className="flex-1 line-clamp-2 font-display text-lg leading-snug font-bold">
            {title}
          </span>
          {favorite && (
            <Heart
              className="size-5 shrink-0 fill-accent text-accent"
              aria-label="Favori"
            />
          )}
        </span>
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted">
          {minutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden />
              {minutes} min
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Users className="size-4" aria-hidden />
            {servings} portions
          </span>
        </span>
      </Link>
      <button
        type="button"
        aria-label={`Actions pour ${title}`}
        onClick={onActions}
        className="m-1 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-accent-soft"
      >
        <MoreVertical className="size-5" aria-hidden />
      </button>
    </li>
  )
}
