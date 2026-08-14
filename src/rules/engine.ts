import { Chess, type Move, type Square as ChessJsSquare } from 'chess.js'
import type { Color, PieceType, Square } from './types'
import { isSquare } from './squares'
import type { GameEvent } from './events'

export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'

const PIECE_BY_CODE: Record<string, PieceType> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

const CODE_BY_PIECE: Record<PieceType, string> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
}

function colorOf(code: string): Color {
  return code === 'w' ? 'white' : 'black'
}

function pieceOf(code: string): PieceType {
  const piece = PIECE_BY_CODE[code]
  if (!piece) throw new Error(`código de peça desconhecido: ${code}`)
  return piece
}

export interface GameEngine {
  turn(): Color
  status(): GameStatus
  isGameOver(): boolean
  /** Casas de destino legais a partir de `from`, sem repetição. */
  legalTargets(from: Square): Square[]
  /** Se este lance obriga a escolher uma peça de promoção. */
  needsPromotion(from: Square, to: Square): boolean
  /**
   * Se este lance captura uma peça — inclui en passant, cuja casa de
   * destino fica vazia na cena (a peça capturada está em outra casa).
   */
  isCapture(from: Square, to: Square): boolean
  /** Executa o lance e devolve o que aconteceu. Lança se for ilegal. */
  move(from: Square, to: Square, promotion?: PieceType): GameEvent[]
  fen(): string
  history(): string[]
}

export function createEngine(fen?: string): GameEngine {
  const chess = fen ? new Chess(fen) : new Chess()

  function movesFrom(from: Square): Move[] {
    // A guarda evita depender do comportamento do chess.js para casa inválida:
    // casa vazia ou do adversário devolve lista vazia, que é o que queremos.
    if (!isSquare(from)) return []
    // Nosso `Square` (types.ts) é `string`; o `Square` do chess.js é uma união
    // literal das 64 casas. isSquare() já validou em runtime que `from` é uma
    // dessas 64, então o cast é seguro.
    return chess.moves({ square: from as ChessJsSquare, verbose: true }) as Move[]
  }

  function turn(): Color {
    return colorOf(chess.turn())
  }

  function status(): GameStatus {
    if (chess.isCheckmate()) return 'checkmate'
    // Afogamento antes de empate: isDraw() do chess.js também cobre afogamento.
    if (chess.isStalemate()) return 'stalemate'
    if (chess.isDraw()) return 'draw'
    if (chess.isCheck()) return 'check'
    return 'playing'
  }

  function eventsFor(move: Move): GameEvent[] {
    const events: GameEvent[] = []
    const color = colorOf(move.color)
    const piece = pieceOf(move.piece)

    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rank = color === 'white' ? '1' : '8'
      const kingside = move.isKingsideCastle()
      events.push({
        kind: 'castled',
        color,
        kingFrom: move.from,
        kingTo: move.to,
        rookFrom: `${kingside ? 'h' : 'a'}${rank}`,
        rookTo: `${kingside ? 'f' : 'd'}${rank}`,
      })
    } else if (move.captured) {
      // No en passant a peça capturada não está na casa de destino, e sim
      // na coluna do destino com a fileira de origem.
      const capturedAt = move.isEnPassant() ? `${move.to[0]}${move.from[1]}` : move.to
      events.push({
        kind: 'captured',
        attacker: piece,
        attackerColor: color,
        defender: pieceOf(move.captured),
        defenderColor: color === 'white' ? 'black' : 'white',
        from: move.from,
        to: move.to,
        capturedAt,
      })
    } else {
      events.push({ kind: 'moved', piece, color, from: move.from, to: move.to })
    }

    if (move.promotion) {
      events.push({
        kind: 'promoted',
        color,
        square: move.to,
        to: pieceOf(move.promotion),
      })
    }

    // Depois do lance, quem está para jogar é justamente quem pode estar em xeque.
    if (chess.isCheck()) {
      events.push({ kind: 'check', color: turn(), mate: chess.isCheckmate() })
    }

    return events
  }

  return {
    turn,
    status,
    isGameOver: () => chess.isGameOver(),
    legalTargets: (from) => [...new Set(movesFrom(from).map((m) => m.to))],
    needsPromotion: (from, to) =>
      movesFrom(from).some((m) => m.to === to && m.isPromotion()),
    // `Move.isCapture()` do chess.js só cobre captura comum — en passant
    // sinaliza por uma flag própria (EP_CAPTURE), então checamos as duas.
    isCapture: (from, to) =>
      movesFrom(from).some((m) => m.to === to && (m.isCapture() || m.isEnPassant())),
    move(from, to, promotion) {
      const move = chess.move({
        from,
        to,
        promotion: promotion ? CODE_BY_PIECE[promotion] : undefined,
      }) as Move
      return eventsFor(move)
    },
    fen: () => chess.fen(),
    history: () => chess.history(),
  }
}
