import type { Color, PieceType } from '../rules/types'
import type { GameStatus } from '../rules/engine'

const NOME: Record<Color, string> = { white: 'brancas', black: 'pretas' }

/** Quantas peças de cada tipo cada lado começa a partida. */
const INICIAIS: Record<PieceType, number> = {
  pawn: 8,
  rook: 2,
  knight: 2,
  bishop: 2,
  queen: 1,
  king: 1,
}

const ORDEM: PieceType[] = ['queen', 'rook', 'bishop', 'knight', 'pawn']

export function formatTurn(turn: Color, status: GameStatus): string {
  if (status === 'checkmate') {
    const vencedor = turn === 'white' ? 'pretas' : 'brancas'
    return `Xeque-mate — ${vencedor} vencem`
  }
  if (status === 'stalemate') return 'Empate por afogamento'
  if (status === 'draw') return 'Empate'
  if (status === 'check') return `Vez das ${NOME[turn]} — xeque`
  return `Vez das ${NOME[turn]}`
}

export function formatMoveList(
  history: string[],
): Array<{ number: number; white: string; black: string | null }> {
  const linhas: Array<{ number: number; white: string; black: string | null }> = []
  for (let i = 0; i < history.length; i += 2) {
    linhas.push({
      number: i / 2 + 1,
      white: history[i],
      black: history[i + 1] ?? null,
    })
  }
  return linhas
}

/**
 * Deduz as capturas comparando o tabuleiro com a posição inicial.
 * Promoção pode deixar a diferença negativa (mais damas que o início);
 * nesse caso a contagem é zerada, nunca negativa.
 */
export function formatCaptured(
  placement: Array<{ type: PieceType; color: Color }>,
): Record<Color, PieceType[]> {
  const resultado: Record<Color, PieceType[]> = { white: [], black: [] }

  for (const color of ['white', 'black'] as const) {
    const vivas = placement.filter((p) => p.color === color)
    for (const type of ORDEM) {
      const faltam = INICIAIS[type] - vivas.filter((p) => p.type === type).length
      for (let i = 0; i < Math.max(0, faltam); i++) resultado[color].push(type)
    }
  }

  return resultado
}
