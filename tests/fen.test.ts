import { describe, it, expect } from 'vitest'
import { parseFenPlacement } from '../src/rules/fen'

const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseFenPlacement', () => {
  it('lê as 32 peças da posição inicial', () => {
    expect(parseFenPlacement(INICIAL)).toHaveLength(32)
  })

  it('põe maiúsculas como brancas e minúsculas como pretas', () => {
    const placement = parseFenPlacement(INICIAL)
    expect(placement).toContainEqual({ square: 'e1', type: 'king', color: 'white' })
    expect(placement).toContainEqual({ square: 'd8', type: 'queen', color: 'black' })
    expect(placement).toContainEqual({ square: 'a2', type: 'pawn', color: 'white' })
  })

  it('expande os dígitos de casas vazias', () => {
    const placement = parseFenPlacement('8/8/8/4P3/8/8/8/8 w - - 0 1')
    expect(placement).toEqual([{ square: 'e5', type: 'pawn', color: 'white' }])
  })

  it('lê a primeira fileira do FEN como a oitava do tabuleiro', () => {
    const placement = parseFenPlacement('R7/8/8/8/8/8/8/7r w - - 0 1')
    expect(placement).toContainEqual({ square: 'a8', type: 'rook', color: 'white' })
    expect(placement).toContainEqual({ square: 'h1', type: 'rook', color: 'black' })
  })

  it('lança em FEN com número errado de fileiras', () => {
    expect(() => parseFenPlacement('8/8/8 w - - 0 1')).toThrow()
  })

  it('lança em letra de peça desconhecida', () => {
    expect(() => parseFenPlacement('xnbqkbnr/8/8/8/8/8/8/8 w - - 0 1')).toThrow()
  })
})
