import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { latheFromProfile } from '../src/scene/pieces/lathe'
import { buildPieceGeometry } from '../src/scene/pieces/build'
import { PROFILES, PIECE_HEIGHTS } from '../src/scene/pieces/profiles'

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box) throw new Error('sem bounding box')
  return box
}

describe('latheFromProfile', () => {
  it('gera geometria com posições e normais', () => {
    const geometry = latheFromProfile(PROFILES.pawn)
    expect(geometry.getAttribute('position').count).toBeGreaterThan(0)
    expect(geometry.getAttribute('normal')).toBeDefined()
  })

  it('assenta a base em y=0 e respeita a altura do perfil', () => {
    const box = bounds(latheFromProfile(PROFILES.pawn))
    expect(box.min.y).toBeCloseTo(0, 3)
    expect(box.max.y).toBeCloseTo(PIECE_HEIGHTS.pawn, 3)
  })

  it('fica simétrica em torno do eixo vertical', () => {
    const box = bounds(latheFromProfile(PROFILES.pawn))
    expect(box.min.x).toBeCloseTo(-box.max.x, 3)
    expect(box.min.z).toBeCloseTo(-box.max.z, 3)
  })
})

describe('buildPieceGeometry', () => {
  it('constrói o peão com a base em y=0 e a altura declarada', () => {
    const box = bounds(buildPieceGeometry('pawn'))
    expect(box.min.y).toBeCloseTo(0, 3)
    expect(box.max.y).toBeCloseTo(PIECE_HEIGHTS.pawn, 3)
  })

  it('mantém o peão dentro do raio máximo', () => {
    const box = bounds(buildPieceGeometry('pawn'))
    expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(0.4 + 1e-6)
  })

  it('leva torre, rainha e rei à altura final com os detalhes', () => {
    for (const type of ['rook', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      expect(box.max.y, type).toBeCloseTo(PIECE_HEIGHTS[type], 2)
    }
  })

  it('acrescenta altura ao corpo de revolução da torre e da rainha', () => {
    for (const type of ['rook', 'queen'] as const) {
      const lathe = bounds(latheFromProfile(PROFILES[type]))
      const full = bounds(buildPieceGeometry(type))
      expect(full.max.y, type).toBeGreaterThan(lathe.max.y)
    }
  })

  it('deixa o bispo inteiro na revolução — o sulco está no perfil', () => {
    const lathe = bounds(latheFromProfile(PROFILES.bishop))
    const full = bounds(buildPieceGeometry('bishop'))
    expect(full.max.y).toBeCloseTo(lathe.max.y, 6)
  })

  it('mantém todas as peças de revolução dentro do raio máximo', () => {
    for (const type of ['pawn', 'knight', 'rook', 'bishop', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      const radius = Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)
      expect(radius, type).toBeLessThanOrEqual(0.4 + 1e-6)
    }
  })

  it('assenta toda peça com a base em y=0', () => {
    for (const type of ['pawn', 'knight', 'rook', 'bishop', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      expect(box.min.y, type).toBeCloseTo(0, 3)
    }
  })
})
