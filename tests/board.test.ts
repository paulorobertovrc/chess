import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createBoard } from '../src/scene/board'
import { squareToWorld } from '../src/scene/coords'
import { ALL_SQUARES } from '../src/rules/squares'

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  return mesh.material as THREE.MeshStandardMaterial
}

describe('board', () => {
  it('cria uma casa por posição do tabuleiro', () => {
    const board = createBoard()
    for (const sq of ALL_SQUARES) {
      const mesh = board.squareMesh(sq)
      const { x, z } = squareToWorld(sq)
      expect(mesh.position.x).toBeCloseTo(x)
      expect(mesh.position.z).toBeCloseTo(z)
    }
  })

  it('deixa o topo das casas em y = 0', () => {
    const board = createBoard()
    const box = new THREE.Box3().setFromObject(board.squareMesh('e4'))
    expect(box.max.y).toBeCloseTo(0)
  })

  it('alterna as cores das casas, com a1 escura', () => {
    const board = createBoard()
    const a1 = materialOf(board.squareMesh('a1')).color.getHex()
    const b1 = materialOf(board.squareMesh('b1')).color.getHex()
    const a2 = materialOf(board.squareMesh('a2')).color.getHex()
    const h8 = materialOf(board.squareMesh('h8')).color.getHex()
    expect(a1).not.toBe(b1)
    expect(b1).toBe(a2)
    // a1 e h8 estão na mesma diagonal: mesma cor.
    expect(h8).toBe(a1)
  })

  it('dá material próprio a cada casa, para destacar uma sem afetar as outras', () => {
    const board = createBoard()
    expect(materialOf(board.squareMesh('a1'))).not.toBe(materialOf(board.squareMesh('a3')))
  })

  it('acende e apaga o destaque de uma casa', () => {
    const board = createBoard()
    const mat = materialOf(board.squareMesh('e4'))
    expect(mat.emissive.getHex()).toBe(0x000000)

    board.setHighlight('e4', 'move')
    expect(mat.emissive.getHex()).not.toBe(0x000000)

    board.setHighlight('e4', null)
    expect(mat.emissive.getHex()).toBe(0x000000)
  })

  it('usa cores distintas para seleção, movimento e captura', () => {
    const board = createBoard()
    const hexOf = (sq: string, kind: 'selected' | 'move' | 'capture') => {
      board.setHighlight(sq, kind)
      return materialOf(board.squareMesh(sq)).emissive.getHex()
    }
    const hexes = [hexOf('a1', 'selected'), hexOf('a2', 'move'), hexOf('a3', 'capture')]
    expect(new Set(hexes).size).toBe(3)
  })

  it('limpa todos os destaques de uma vez', () => {
    const board = createBoard()
    board.setHighlight('e4', 'move')
    board.setHighlight('d5', 'capture')
    board.clearHighlights()
    for (const sq of ['e4', 'd5']) {
      expect(materialOf(board.squareMesh(sq)).emissive.getHex()).toBe(0x000000)
    }
  })

  it('lança ao pedir casa inexistente', () => {
    const board = createBoard()
    expect(() => board.squareMesh('z9')).toThrow()
  })
})
