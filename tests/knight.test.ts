import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildKnightGeometry } from '../src/scene/pieces/knight'
import { buildPieceGeometry } from '../src/scene/pieces/build'
import { PIECE_HEIGHTS } from '../src/scene/pieces/profiles'

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box) throw new Error('sem bounding box')
  return box
}

describe('cavalo', () => {
  it('assenta a base em y=0', () => {
    expect(bounds(buildKnightGeometry()).min.y).toBeCloseTo(0, 3)
  })

  it('respeita PIECE_HEIGHTS.knight', () => {
    const box = bounds(buildKnightGeometry())
    expect(box.max.y).toBeCloseTo(PIECE_HEIGHTS.knight, 2)
  })

  it('cabe na casa', () => {
    const box = bounds(buildKnightGeometry())
    const radius = Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)
    expect(radius).toBeLessThanOrEqual(0.4 + 1e-6)
  })

  it('aponta o focinho para −Z, na direção do adversário das brancas', () => {
    const box = bounds(buildKnightGeometry())
    expect(Math.abs(box.min.z)).toBeGreaterThan(box.max.z)
  })

  it('é mais estreito em X que em Z — a silhueta é lateral', () => {
    const box = bounds(buildKnightGeometry())
    expect(box.max.x - box.min.x).toBeLessThan(box.max.z - box.min.z)
  })

  it('é o que buildPieceGeometry devolve para knight', () => {
    expect(bounds(buildPieceGeometry('knight')).max.y).toBeCloseTo(
      bounds(buildKnightGeometry()).max.y,
      6,
    )
  })
})
