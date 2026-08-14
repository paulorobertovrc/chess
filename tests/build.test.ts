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
})
