import type { Color, PieceType } from '../rules/types'
import type { GameStatus } from '../rules/engine'
import { formatCaptured, formatMoveList, formatTurn } from './format'

export interface HudState {
  turn: Color
  status: GameStatus
  history: string[]
  placement: Array<{ type: PieceType; color: Color }>
}

const SIMBOLO: Record<Color, Record<PieceType, string>> = {
  white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
}

export interface Hud {
  update(state: HudState): void
  /** Substitui o status por uma mensagem de erro visível e trava o painel. */
  showFatal(message: string): void
}

export function createHud(container: HTMLElement): Hud {
  container.innerHTML = `
    <div class="hud-status"></div>
    <div class="hud-captured" data-side="black"></div>
    <ol class="hud-moves"></ol>
    <div class="hud-captured" data-side="white"></div>
  `

  const status = container.querySelector<HTMLElement>('.hud-status')
  const moves = container.querySelector<HTMLOListElement>('.hud-moves')
  const capturedWhite = container.querySelector<HTMLElement>('[data-side="white"]')
  const capturedBlack = container.querySelector<HTMLElement>('[data-side="black"]')
  if (!status || !moves || !capturedWhite || !capturedBlack) {
    throw new Error('HUD não pôde montar seus elementos')
  }

  return {
    update(state) {
      status.textContent = formatTurn(state.turn, state.status)

      moves.replaceChildren(
        ...formatMoveList(state.history).map((linha) => {
          const li = document.createElement('li')
          li.textContent = `${linha.white}${linha.black ? ` ${linha.black}` : ''}`
          return li
        }),
      )

      const captured = formatCaptured(state.placement)
      // As peças brancas capturadas são troféu das pretas, e vice-versa.
      capturedWhite.textContent = captured.white.map((t) => SIMBOLO.white[t]).join('')
      capturedBlack.textContent = captured.black.map((t) => SIMBOLO.black[t]).join('')
    },

    showFatal(message) {
      status.textContent = message
      container.classList.add('hud-fatal')
    },
  }
}
