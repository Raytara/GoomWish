import { useEffect, useRef } from 'react'
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'

// Durée de l'appui avant d'ouvrir le menu (en millisecondes).
const LONG_PRESS_MS = 500
// Si le doigt bouge de plus de 10 px, c'est un défilement : on annule.
const MOVE_TOLERANCE_PX = 10

/**
 * Détecte un appui long sur un élément (doigt ou souris).
 * Sur ordinateur, le clic droit ouvre aussi le menu.
 *
 * Les gestionnaires renvoyés sont à étaler sur l'élément :
 *   <li {...useLongPress(ouvrirMenu)}>
 */
export function useLongPress(onLongPress: () => void, enabled = true) {
  // Minuteur en cours et position du doigt au début de l'appui.
  const timer = useRef<number | null>(null)
  const start = useRef({ x: 0, y: 0 })
  // Vrai si l'appui long vient d'avoir lieu : le clic qui suit doit être ignoré.
  const longPressDone = useRef(false)

  function clearTimer() {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  // Si l'élément disparaît pendant l'appui, on nettoie le minuteur.
  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  function onPointerDown(e: ReactPointerEvent) {
    if (!enabled) return
    // Le clic droit est géré séparément par onContextMenu.
    if (e.pointerType === 'mouse' && e.button !== 0) return

    longPressDone.current = false
    start.current = { x: e.clientX, y: e.clientY }
    clearTimer()
    timer.current = window.setTimeout(() => {
      timer.current = null
      longPressDone.current = true
      // Petite vibration ; certains appareils ne la proposent pas.
      try {
        navigator.vibrate(10)
      } catch {
        // Pas de vibration disponible, ce n'est pas grave.
      }
      onLongPress()
    }, LONG_PRESS_MS)
  }

  function onPointerMove(e: ReactPointerEvent) {
    const dx = Math.abs(e.clientX - start.current.x)
    const dy = Math.abs(e.clientY - start.current.y)
    if (dx > MOVE_TOLERANCE_PX || dy > MOVE_TOLERANCE_PX) clearTimer()
  }

  function onPointerUp() {
    clearTimer()
  }

  function onPointerCancel() {
    clearTimer()
  }

  function onPointerLeave() {
    clearTimer()
  }

  // Après un appui long, le navigateur envoie quand même un clic :
  // on l'empêche pour ne pas ouvrir la recette.
  function onClickCapture(e: ReactMouseEvent) {
    if (!longPressDone.current) return
    longPressDone.current = false
    e.preventDefault()
    e.stopPropagation()
  }

  function onContextMenu(e: ReactMouseEvent) {
    if (!enabled) return
    // Remplace le menu du navigateur par le nôtre.
    e.preventDefault()
    clearTimer()
    onLongPress()
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerLeave,
    onClickCapture,
    onContextMenu,
  }
}
