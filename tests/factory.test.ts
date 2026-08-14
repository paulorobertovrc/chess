import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createPieceFactory, INITIAL_POSITION } from '../src/scene/pieces/factory'
import { squareToWorld } from '../src/scene/coords'

describe('INITIAL_POSITION', () => {
  it('tem 32 peças em casas distintas', () => {
    expect(INITIAL_POSITION).toHaveLength(32)
    expect(new Set(INITIAL_POSITION.map((p) => p.square)).size).toBe(32)
  })

  it('põe 8 peões de cada cor na segunda e sétima fileiras', () => {
    const pawns = (color: 'white' | 'black') =>
      INITIAL_POSITION.filter((p) => p.type === 'pawn' && p.color === color)
    expect(pawns('white')).toHaveLength(8)
    expect(pawns('black')).toHaveLength(8)
    expect(pawns('white').every((p) => p.square[1] === '2')).toBe(true)
    expect(pawns('black').every((p) => p.square[1] === '7')).toBe(true)
  })

  it('põe os reis em e1/e8 e as damas em d1/d8', () => {
    const at = (square: string) => INITIAL_POSITION.find((p) => p.square === square)
    expect(at('e1')).toMatchObject({ type: 'king', color: 'white' })
    expect(at('e8')).toMatchObject({ type: 'king', color: 'black' })
    expect(at('d1')).toMatchObject({ type: 'queen', color: 'white' })
    expect(at('d8')).toMatchObject({ type: 'queen', color: 'black' })
  })

  it('põe a fileira de trás na ordem clássica: T C B D R B C T', () => {
    const order: Array<{ type: string; square: string }> = [
      { square: 'a1', type: 'rook' },
      { square: 'b1', type: 'knight' },
      { square: 'c1', type: 'bishop' },
      { square: 'd1', type: 'queen' },
      { square: 'e1', type: 'king' },
      { square: 'f1', type: 'bishop' },
      { square: 'g1', type: 'knight' },
      { square: 'h1', type: 'rook' },
    ]
    const at = (square: string) => INITIAL_POSITION.find((p) => p.square === square)
    for (const { square, type } of order) {
      expect(at(square), `white ${square}`).toMatchObject({ type, color: 'white' })
    }
    for (const { square, type } of order) {
      const blackSquare = `${square[0]}8`
      expect(at(blackSquare), `black ${blackSquare}`).toMatchObject({ type, color: 'black' })
    }
  })

  it('dá a cada lado 2 torres, 2 cavalos e 2 bispos', () => {
    for (const color of ['white', 'black'] as const) {
      for (const type of ['rook', 'knight', 'bishop'] as const) {
        expect(
          INITIAL_POSITION.filter((p) => p.color === color && p.type === type),
          `${color} ${type}`,
        ).toHaveLength(2)
      }
    }
  })
})

describe('createPieceFactory', () => {
  it('põe o pivô da peça na base, no centro da casa', () => {
    const factory = createPieceFactory()
    const piece = factory.create('queen', 'white', 'd1')
    const at = squareToWorld('d1')
    expect(piece.root.position.x).toBeCloseTo(at.x)
    expect(piece.root.position.y).toBeCloseTo(0)
    expect(piece.root.position.z).toBeCloseTo(at.z)

    // Nada da malha desce abaixo do pivô: a peça se apoia nele.
    const box = new THREE.Box3().setFromObject(piece.root)
    expect(box.min.y).toBeCloseTo(0, 3)
  })

  it('gira as peças pretas meia volta para que se encarem', () => {
    const factory = createPieceFactory()
    const white = factory.create('knight', 'white', 'b1')
    const black = factory.create('knight', 'black', 'b8')
    expect(Math.abs(black.root.rotation.y - white.root.rotation.y)).toBeCloseTo(Math.PI)
  })

  it('usa materiais distintos para cada cor', () => {
    const factory = createPieceFactory()
    const meshOf = (color: 'white' | 'black', square: string) =>
      factory.create('pawn', color, square).root.children[0] as THREE.Mesh
    const wm = meshOf('white', 'a2').material as THREE.MeshStandardMaterial
    const bm = meshOf('black', 'a7').material as THREE.MeshStandardMaterial
    expect(wm.color.getHex()).not.toBe(bm.color.getHex())
  })

  it('reaproveita a mesma geometria entre peças do mesmo tipo', () => {
    const factory = createPieceFactory()
    const a = factory.create('pawn', 'white', 'a2').root.children[0] as THREE.Mesh
    const b = factory.create('pawn', 'black', 'h7').root.children[0] as THREE.Mesh
    expect(a.geometry).toBe(b.geometry)
  })

  it('projeta sombra em todas as peças', () => {
    const factory = createPieceFactory()
    const mesh = factory.create('rook', 'white', 'a1').root.children[0] as THREE.Mesh
    expect(mesh.castShadow).toBe(true)
  })

  it('monta a posição inicial com 32 peças na cena', () => {
    const factory = createPieceFactory()
    const { group, pieces } = factory.createInitialPosition()
    expect(pieces).toHaveLength(32)
    expect(group.children).toHaveLength(32)
  })
})
