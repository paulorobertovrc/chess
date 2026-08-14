import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createPieceFactory } from '../src/scene/pieces/factory'
import { createRegistry } from '../src/scene/pieces/registry'
import { squareToWorld } from '../src/scene/coords'

function setup() {
  const factory = createPieceFactory()
  const { group, pieces } = factory.createInitialPosition()
  return { factory, group, registry: createRegistry(pieces, group, factory) }
}

describe('createRegistry', () => {
  it('encontra a peça de uma casa ocupada e devolve null na vazia', () => {
    const { registry } = setup()
    expect(registry.at('e1')).toMatchObject({ type: 'king', color: 'white' })
    expect(registry.at('e4')).toBeNull()
  })

  it('volta do mesh para a peça, subindo a hierarquia', () => {
    const { registry } = setup()
    const piece = registry.at('d1')
    if (!piece) throw new Error('esperava a dama branca em d1')
    const mesh = piece.root.children[0]
    expect(registry.forObject(mesh)).toBe(piece)
  })

  it('devolve null para um objeto que não pertence a peça alguma', () => {
    const { registry } = setup()
    expect(registry.forObject(new THREE.Mesh())).toBeNull()
  })

  it('move a peça de casa, atualizando índice e posição de mundo', () => {
    const { registry } = setup()
    const piece = registry.at('e2')
    if (!piece) throw new Error('esperava o peão branco em e2')

    registry.move('e2', 'e4')

    expect(registry.at('e2')).toBeNull()
    expect(registry.at('e4')).toBe(piece)
    expect(piece.square).toBe('e4')
    const at = squareToWorld('e4')
    expect(piece.root.position.x).toBeCloseTo(at.x)
    expect(piece.root.position.z).toBeCloseTo(at.z)
  })

  it('lança ao mover de uma casa vazia', () => {
    const { registry } = setup()
    expect(() => registry.move('e4', 'e5')).toThrow()
  })

  it('lança ao mover para uma casa ocupada — capturar é remover antes', () => {
    const { registry } = setup()
    expect(() => registry.move('a1', 'a2')).toThrow()
  })

  it('remove a peça da casa e do grafo de cena', () => {
    const { registry, group } = setup()
    const antes = group.children.length
    const removida = registry.remove('e7')

    expect(removida).toMatchObject({ type: 'pawn', color: 'black' })
    expect(registry.at('e7')).toBeNull()
    expect(group.children).toHaveLength(antes - 1)
    expect(group.children).not.toContain(removida.root)
  })

  it('lança ao remover de casa vazia', () => {
    const { registry } = setup()
    expect(() => registry.remove('e4')).toThrow()
  })

  it('promove trocando a peça, preservando cor e casa', () => {
    const { registry, group } = setup()
    const antes = group.children.length
    const peao = registry.at('a2')

    const nova = registry.promote('a2', 'queen')

    expect(nova.type).toBe('queen')
    expect(nova.color).toBe('white')
    expect(nova.square).toBe('a2')
    expect(registry.at('a2')).toBe(nova)
    expect(group.children).toHaveLength(antes)
    expect(group.children).not.toContain(peao?.root)
    expect(group.children).toContain(nova.root)
  })

  it('descreve a ocupação inteira do tabuleiro', () => {
    const { registry } = setup()
    const placement = registry.placement()
    expect(placement).toHaveLength(32)
    expect(placement).toContainEqual({ square: 'e1', type: 'king', color: 'white' })
    expect(placement).toContainEqual({ square: 'h7', type: 'pawn', color: 'black' })
  })
})
