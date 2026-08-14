import { describe, it, expect } from 'vitest'
import { createEngine } from '../src/rules/engine'

describe('eventos de lance', () => {
  it('emite `moved` num lance simples', () => {
    const engine = createEngine()
    expect(engine.move('e2', 'e4')).toEqual([
      { kind: 'moved', piece: 'pawn', color: 'white', from: 'e2', to: 'e4' },
    ])
  })

  it('emite `captured` com atacante, defensor e casa da captura', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('d7', 'd5')
    expect(engine.move('e4', 'd5')).toEqual([
      {
        kind: 'captured',
        attacker: 'pawn',
        attackerColor: 'white',
        defender: 'pawn',
        defenderColor: 'black',
        from: 'e4',
        to: 'd5',
        capturedAt: 'd5',
      },
    ])
  })

  it('no en passant, a casa da captura difere da casa de destino', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('a7', 'a6')
    engine.move('e4', 'e5')
    engine.move('d7', 'd5')

    const events = engine.move('e5', 'd6')
    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      kind: 'captured',
      attacker: 'pawn',
      attackerColor: 'white',
      defender: 'pawn',
      defenderColor: 'black',
      from: 'e5',
      to: 'd6',
      capturedAt: 'd5',
    })
  })

  it('emite `castled` com as quatro casas no roque curto', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('e7', 'e5')
    engine.move('g1', 'f3')
    engine.move('b8', 'c6')
    engine.move('f1', 'c4')
    engine.move('g8', 'f6')

    expect(engine.move('e1', 'g1')).toEqual([
      {
        kind: 'castled',
        color: 'white',
        kingFrom: 'e1',
        kingTo: 'g1',
        rookFrom: 'h1',
        rookTo: 'f1',
      },
    ])
  })

  it('emite `castled` com as quatro casas no roque longo', () => {
    const engine = createEngine()
    engine.move('d2', 'd4')
    engine.move('d7', 'd5')
    engine.move('b1', 'c3')
    engine.move('b8', 'c6')
    engine.move('c1', 'f4')
    engine.move('c8', 'f5')
    engine.move('d1', 'd2')
    engine.move('d8', 'd7')

    expect(engine.move('e1', 'c1')).toEqual([
      {
        kind: 'castled',
        color: 'white',
        kingFrom: 'e1',
        kingTo: 'c1',
        rookFrom: 'a1',
        rookTo: 'd1',
      },
    ])
  })

  it('emite `moved` seguido de `promoted` na promoção', () => {
    // Rei preto em h5, fora do alcance da dama em a8: a promoção não dá xeque,
    // então a lista de eventos tem exatamente dois elementos.
    const engine = createEngine('8/P7/8/7k/8/8/8/K7 w - - 0 1')
    expect(engine.move('a7', 'a8', 'queen')).toEqual([
      { kind: 'moved', piece: 'pawn', color: 'white', from: 'a7', to: 'a8' },
      { kind: 'promoted', color: 'white', square: 'a8', to: 'queen' },
    ])
  })

  it('promove para a peça escolhida, não sempre para dama', () => {
    const engine = createEngine('8/P7/8/7k/8/8/8/K7 w - - 0 1')
    const events = engine.move('a7', 'a8', 'knight')
    expect(events).toContainEqual({
      kind: 'promoted',
      color: 'white',
      square: 'a8',
      to: 'knight',
    })
  })

  it('emite `check` apontando quem está em xeque', () => {
    const engine = createEngine()
    engine.move('f2', 'f3')
    engine.move('e7', 'e5')
    engine.move('g2', 'g4')

    const events = engine.move('d8', 'h4')
    expect(events).toContainEqual({ kind: 'check', color: 'white', mate: true })
    expect(engine.status()).toBe('checkmate')
    expect(engine.isGameOver()).toBe(true)
  })

  it('marca xeque sem mate com `mate: false`', () => {
    // 1.e4 f5 2.Dh5+ — xeque pela diagonal h5-e8, e as pretas defendem com g6.
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('f7', 'f5')

    const events = engine.move('d1', 'h5')
    expect(events).toContainEqual({ kind: 'check', color: 'black', mate: false })
    expect(engine.status()).toBe('check')
    expect(engine.isGameOver()).toBe(false)
  })

  it('não emite evento nenhum além do lance quando nada especial acontece', () => {
    const engine = createEngine()
    expect(engine.move('g1', 'f3')).toHaveLength(1)
  })
})
