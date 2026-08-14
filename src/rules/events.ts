import type { Color, PieceType, Square } from './types'

/**
 * O que aconteceu num lance. É o contrato entre a camada de regras e a cena:
 * `rules/` produz, `scene/` (Fase 1) e `director/` (Fase 2) consomem.
 */
export type GameEvent =
  | {
      kind: 'moved'
      piece: PieceType
      color: Color
      from: Square
      to: Square
    }
  | {
      kind: 'captured'
      attacker: PieceType
      attackerColor: Color
      defender: PieceType
      defenderColor: Color
      from: Square
      to: Square
      /**
       * Onde está a peça capturada. Difere de `to` no en passant:
       * o peão que captura vai para a casa vazia atrás do defensor.
       */
      capturedAt: Square
    }
  | {
      kind: 'castled'
      color: Color
      kingFrom: Square
      kingTo: Square
      rookFrom: Square
      rookTo: Square
    }
  | {
      kind: 'promoted'
      color: Color
      square: Square
      to: PieceType
    }
  | {
      kind: 'check'
      /** Cor de quem ESTÁ em xeque — o lado que vai jogar agora. */
      color: Color
      mate: boolean
    }
