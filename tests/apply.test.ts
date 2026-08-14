import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createPieceFactory } from '../src/scene/pieces/factory'
import { createRegistry } from '../src/scene/pieces/registry'
import { applyEvents } from '../src/scene/apply'
import { reconcile } from '../src/scene/reconcile'
import { createEngine } from '../src/rules/engine'

function setup() {
  const factory = createPieceFactory()
  const { group, pieces } = factory.createInitialPosition()
  const registry = createRegistry(pieces, group, factory)
  return { registry, engine: createEngine() }
}

/** Executa o lance no motor e reflete na cena, como o jogo fará. */
function play(engine: ReturnType<typeof createEngine>, registry: ReturnType<typeof createRegistry>, from: string, to: string, promotion?: 'queen' | 'knight') {
  applyEvents(engine.move(from, to, promotion), registry)
  reconcile(registry, engine.fen())
}

describe('applyEvents + reconcile', () => {
  it('move a peça de casa', () => {
    const { registry, engine } = setup()
    play(engine, registry, 'e2', 'e4')
    expect(registry.at('e2')).toBeNull()
    expect(registry.at('e4')).toMatchObject({ type: 'pawn', color: 'white' })
  })

  it('remove a peça capturada e ocupa a casa', () => {
    const { registry, engine } = setup()
    play(engine, registry, 'e2', 'e4')
    play(engine, registry, 'd7', 'd5')
    play(engine, registry, 'e4', 'd5')

    const ocupante = registry.at('d5')
    expect(ocupante).toMatchObject({ type: 'pawn', color: 'white' })
    expect(registry.placement()).toHaveLength(31)
  })

  it('no en passant remove o peão que ficou para trás', () => {
    const { registry, engine } = setup()
    play(engine, registry, 'e2', 'e4')
    play(engine, registry, 'a7', 'a6')
    play(engine, registry, 'e4', 'e5')
    play(engine, registry, 'd7', 'd5')
    play(engine, registry, 'e5', 'd6')

    expect(registry.at('d5')).toBeNull()
    expect(registry.at('d6')).toMatchObject({ type: 'pawn', color: 'white' })
    expect(registry.placement()).toHaveLength(31)
  })

  it('move rei e torre no roque', () => {
    const { registry, engine } = setup()
    play(engine, registry, 'e2', 'e4')
    play(engine, registry, 'e7', 'e5')
    play(engine, registry, 'g1', 'f3')
    play(engine, registry, 'b8', 'c6')
    play(engine, registry, 'f1', 'c4')
    play(engine, registry, 'g8', 'f6')
    play(engine, registry, 'e1', 'g1')

    expect(registry.at('g1')).toMatchObject({ type: 'king', color: 'white' })
    expect(registry.at('f1')).toMatchObject({ type: 'rook', color: 'white' })
    expect(registry.at('e1')).toBeNull()
    expect(registry.at('h1')).toBeNull()
  })

  it('troca a peça na promoção', () => {
    // Cena montada à mão para casar com o FEN: a posição inicial de 32 peças
    // não serve aqui, e reconcile() reprovaria qualquer divergência.
    const factory = createPieceFactory()
    const group = new THREE.Group()
    const pieces = [
      factory.create('pawn', 'white', 'a7'),
      factory.create('king', 'white', 'h1'),
      factory.create('king', 'black', 'h8'),
    ]
    for (const p of pieces) group.add(p.root)
    const registry = createRegistry(pieces, group, factory)
    const engine = createEngine('7k/P7/8/8/8/8/8/7K w - - 0 1')

    applyEvents(engine.move('a7', 'a8', 'queen'), registry)
    reconcile(registry, engine.fen())

    expect(registry.at('a8')).toMatchObject({ type: 'queen', color: 'white' })
    expect(registry.at('a7')).toBeNull()
  })
})

describe('reconcile', () => {
  it('passa quando cena e motor concordam', () => {
    const { registry, engine } = setup()
    expect(() => reconcile(registry, engine.fen())).not.toThrow()
  })

  it('lança quando a cena tem peça a mais', () => {
    const { registry, engine } = setup()
    engine.move('e2', 'e4') // motor avançou, cena não
    expect(() => reconcile(registry, engine.fen())).toThrow(/e2|e4/)
  })

  it('lança quando a cena tem peça de tipo errado', () => {
    const { registry, engine } = setup()
    registry.promote('a2', 'queen')
    expect(() => reconcile(registry, engine.fen())).toThrow(/a2/)
  })

  it('lança quando falta peça na cena', () => {
    const { registry, engine } = setup()
    registry.remove('h1')
    expect(() => reconcile(registry, engine.fen())).toThrow(/h1/)
  })
})
