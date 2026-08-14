import { describe, it, expect } from 'vitest'
import { PROFILES, PIECE_HEIGHTS, MAX_PIECE_RADIUS, profileTop } from '../src/scene/pieces/profiles'
import type { PieceType } from '../src/rules/types'

const TYPES: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']

describe('perfis de revolução', () => {
  it('define um perfil para cada tipo de peça', () => {
    for (const type of TYPES) {
      expect(PROFILES[type].length, type).toBeGreaterThan(3)
    }
  })

  it('mantém todo raio estritamente positivo (exigência do LatheGeometry)', () => {
    for (const type of TYPES) {
      for (const [radius] of PROFILES[type]) {
        expect(radius, type).toBeGreaterThan(0)
      }
    }
  })

  it('não deixa nenhuma peça encostar na casa vizinha', () => {
    for (const type of TYPES) {
      for (const [radius] of PROFILES[type]) {
        expect(radius, type).toBeLessThanOrEqual(MAX_PIECE_RADIUS)
      }
    }
  })

  it('sobe monotonicamente em altura', () => {
    for (const type of TYPES) {
      const heights = PROFILES[type].map(([, h]) => h)
      for (let i = 1; i < heights.length; i++) {
        expect(heights[i], `${type}[${i}]`).toBeGreaterThanOrEqual(heights[i - 1])
      }
    }
  })

  it('começa em y=0 e nunca ultrapassa a altura final da peça', () => {
    for (const type of TYPES) {
      expect(PROFILES[type][0][1], type).toBe(0)
      expect(profileTop(type), type).toBeLessThanOrEqual(PIECE_HEIGHTS[type] + 1e-9)
    }
  })

  it('mantém a hierarquia clássica de alturas', () => {
    const { king, queen, bishop, knight, rook, pawn } = PIECE_HEIGHTS
    expect(king).toBeGreaterThan(queen)
    expect(queen).toBeGreaterThan(bishop)
    expect(bishop).toBeGreaterThan(knight)
    expect(knight).toBeGreaterThan(rook)
    expect(rook).toBeGreaterThan(pawn)
  })
})
