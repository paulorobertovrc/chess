import { describe, it, expect } from 'vitest'
import { formatTurn, formatMoveList, formatCaptured } from '../src/ui/format'

describe('formatTurn', () => {
  it('anuncia de quem é a vez', () => {
    expect(formatTurn('white', 'playing')).toBe('Vez das brancas')
    expect(formatTurn('black', 'playing')).toBe('Vez das pretas')
  })

  it('avisa xeque sem esconder de quem é a vez', () => {
    expect(formatTurn('black', 'check')).toBe('Vez das pretas — xeque')
  })

  it('anuncia o fim da partida', () => {
    expect(formatTurn('black', 'checkmate')).toBe('Xeque-mate — brancas vencem')
    expect(formatTurn('white', 'checkmate')).toBe('Xeque-mate — pretas vencem')
    expect(formatTurn('white', 'stalemate')).toBe('Empate por afogamento')
    expect(formatTurn('white', 'draw')).toBe('Empate')
  })
})

describe('formatMoveList', () => {
  it('agrupa os lances em pares numerados', () => {
    expect(formatMoveList(['e4', 'e5', 'Nf3'])).toEqual([
      { number: 1, white: 'e4', black: 'e5' },
      { number: 2, white: 'Nf3', black: null },
    ])
  })

  it('devolve lista vazia sem lances', () => {
    expect(formatMoveList([])).toEqual([])
  })
})

describe('formatCaptured', () => {
  it('deduz as capturadas a partir do que sobrou no tabuleiro', () => {
    const placement = [
      { type: 'king' as const, color: 'white' as const },
      { type: 'king' as const, color: 'black' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).toHaveLength(15)
    expect(captured.black).toHaveLength(15)
  })

  it('não acusa captura na posição inicial', () => {
    const placement = [
      ...Array.from({ length: 8 }, () => ({ type: 'pawn' as const, color: 'white' as const })),
      ...Array.from({ length: 8 }, () => ({ type: 'pawn' as const, color: 'black' as const })),
      { type: 'rook' as const, color: 'white' as const },
      { type: 'rook' as const, color: 'white' as const },
      { type: 'knight' as const, color: 'white' as const },
      { type: 'knight' as const, color: 'white' as const },
      { type: 'bishop' as const, color: 'white' as const },
      { type: 'bishop' as const, color: 'white' as const },
      { type: 'queen' as const, color: 'white' as const },
      { type: 'king' as const, color: 'white' as const },
      { type: 'rook' as const, color: 'black' as const },
      { type: 'rook' as const, color: 'black' as const },
      { type: 'knight' as const, color: 'black' as const },
      { type: 'knight' as const, color: 'black' as const },
      { type: 'bishop' as const, color: 'black' as const },
      { type: 'bishop' as const, color: 'black' as const },
      { type: 'queen' as const, color: 'black' as const },
      { type: 'king' as const, color: 'black' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).toEqual([])
    expect(captured.black).toEqual([])
  })

  it('conta uma dama promovida como peão que voltou, não como captura negativa', () => {
    // 8 peões brancos viram 7 peões + 1 dama extra: nenhuma captura ocorreu.
    const placement = [
      ...Array.from({ length: 7 }, () => ({ type: 'pawn' as const, color: 'white' as const })),
      { type: 'queen' as const, color: 'white' as const },
      { type: 'queen' as const, color: 'white' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).not.toContain('queen')
  })
})
