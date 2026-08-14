import type { Board } from './scene/board'
import type { PieceRegistry } from './scene/pieces/registry'
import type { GameEngine } from './rules/engine'
import { applyEvents } from './scene/apply'
import { reconcile } from './scene/reconcile'
import type { Color, PieceType, Square } from './rules/types'

export interface GameDeps {
  engine: GameEngine
  board: Board
  registry: PieceRegistry
  /** Chamado depois de todo lance aplicado — a UI se redesenha aqui. */
  onChange?: () => void
  /** Chamado com a cor de quem passa a jogar — a câmera gira aqui. */
  onTurn?: (color: Color) => void
  /** Escolha da peça de promoção. Sem isto, promove para dama. */
  promptPromotion?: (color: Color) => Promise<PieceType>
}

export interface Game {
  selectSquare(square: Square | null): Promise<void>
  selected(): Square | null
  isBusy(): boolean
  /** Verdadeiro depois de uma falha de reconcile — o jogo trava de propósito. */
  isFatal(): boolean
}

export function createGame(deps: GameDeps): Game {
  const { engine, board, registry, onChange, onTurn, promptPromotion } = deps

  let selected: Square | null = null
  let busy = false
  // Uma vez true, nunca volta a false: continuar jogando sobre uma cena que
  // já divergiu do motor é pior do que parar.
  let fatal = false

  function clearSelection(): void {
    selected = null
    board.clearHighlights()
  }

  function select(square: Square): void {
    board.clearHighlights()
    selected = square
    board.setHighlight(square, 'selected')
    for (const target of engine.legalTargets(square)) {
      board.setHighlight(target, engine.isCapture(square, target) ? 'capture' : 'move')
    }
  }

  async function execute(from: Square, to: Square): Promise<void> {
    let promotion: PieceType | undefined
    if (engine.needsPromotion(from, to)) {
      promotion = promptPromotion ? await promptPromotion(engine.turn()) : 'queen'
    }

    applyEvents(engine.move(from, to, promotion), registry)
    try {
      // Trava barata: se cena e motor divergirem, quebra aqui e não três
      // lances adiante, quando a causa já for irrecuperável.
      reconcile(registry, engine.fen())
    } catch (err) {
      fatal = true
      throw err
    }

    clearSelection()
    onChange?.()
    onTurn?.(engine.turn())
  }

  return {
    selected: () => selected,
    isBusy: () => busy,
    isFatal: () => fatal,

    async selectSquare(square) {
      // Estado fatal: o motor e a cena já divergiram, não há lance seguro.
      if (fatal) return
      // A trava existe para a Fase 2, quando o lance passa a durar segundos.
      if (busy || engine.isGameOver()) return

      if (square === null) {
        clearSelection()
        return
      }

      if (selected === null) {
        const piece = registry.at(square)
        if (piece && piece.color === engine.turn()) select(square)
        return
      }

      if (square === selected) {
        clearSelection()
        return
      }

      if (engine.legalTargets(selected).includes(square)) {
        busy = true
        try {
          await execute(selected, square)
        } finally {
          busy = false
        }
        return
      }

      // Clicar em outra peça própria troca a seleção; qualquer outra coisa limpa.
      const piece = registry.at(square)
      if (piece && piece.color === engine.turn()) select(square)
      else clearSelection()
    },
  }
}
