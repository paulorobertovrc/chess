import { describe, it, expect } from 'vitest'
import { squareToWorld, worldToSquare } from '../src/scene/coords'
import { ALL_SQUARES, isSquare } from '../src/rules/squares'

describe('coords', () => {
  it('põe a1 no canto próximo das brancas e h8 no oposto', () => {
    expect(squareToWorld('a1')).toEqual({ x: -3.5, z: 3.5 })
    expect(squareToWorld('h8')).toEqual({ x: 3.5, z: -3.5 })
  })

  it('põe e4 na posição esperada', () => {
    expect(squareToWorld('e4')).toEqual({ x: 0.5, z: 0.5 })
  })

  it('lista exatamente 64 casas distintas', () => {
    expect(ALL_SQUARES).toHaveLength(64)
    expect(new Set(ALL_SQUARES).size).toBe(64)
  })

  it('faz ida e volta em todas as 64 casas', () => {
    for (const sq of ALL_SQUARES) {
      const { x, z } = squareToWorld(sq)
      expect(worldToSquare(x, z)).toBe(sq)
    }
  })

  it('resolve pontos dentro da casa, não só o centro', () => {
    // A casa e4 ocupa x ∈ [0,1] e z ∈ [0,1].
    expect(worldToSquare(0.01, 0.01)).toBe('e4')
    expect(worldToSquare(0.99, 0.99)).toBe('e4')
    // Um passo além, já é a casa vizinha.
    expect(worldToSquare(1.01, 0.5)).toBe('f4')
    expect(worldToSquare(0.5, -0.01)).toBe('e5')
  })

  it('devolve null fora do tabuleiro', () => {
    expect(worldToSquare(4.2, 0)).toBeNull()
    expect(worldToSquare(0, -4.01)).toBeNull()
    expect(worldToSquare(-4.5, 0)).toBeNull()
  })

  it('valida notação de casa', () => {
    expect(isSquare('a1')).toBe(true)
    expect(isSquare('i9')).toBe(false)
    expect(isSquare('e')).toBe(false)
  })

  it('lança em casa inválida', () => {
    expect(() => squareToWorld('z9')).toThrow()
  })
})
