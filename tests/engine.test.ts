import { describe, it, expect } from 'vitest'
import { createEngine } from '../src/rules/engine'

describe('createEngine — consulta', () => {
  it('começa com as brancas e o jogo em andamento', () => {
    const engine = createEngine()
    expect(engine.turn()).toBe('white')
    expect(engine.status()).toBe('playing')
    expect(engine.isGameOver()).toBe(false)
  })

  it('lista os destinos legais de um peão inicial', () => {
    const engine = createEngine()
    expect(new Set(engine.legalTargets('e2'))).toEqual(new Set(['e3', 'e4']))
  })

  it('lista os destinos legais de um cavalo inicial', () => {
    const engine = createEngine()
    expect(new Set(engine.legalTargets('b1'))).toEqual(new Set(['a3', 'c3']))
  })

  it('devolve lista vazia para casa vazia e para peça sem lance', () => {
    const engine = createEngine()
    expect(engine.legalTargets('e4')).toEqual([])
    expect(engine.legalTargets('a1')).toEqual([])
  })

  it('não lista destinos da peça do adversário', () => {
    const engine = createEngine()
    expect(engine.legalTargets('e7')).toEqual([])
  })

  it('não repete a casa de destino numa promoção', () => {
    // Peão branco em a7; a promoção gera 4 lances para a8.
    const engine = createEngine('7k/P7/8/8/8/8/8/7K w - - 0 1')
    expect(engine.legalTargets('a7')).toEqual(['a8'])
  })

  it('reconhece que um lance exige escolha de promoção', () => {
    const engine = createEngine('7k/P7/8/8/8/8/8/7K w - - 0 1')
    expect(engine.needsPromotion('a7', 'a8')).toBe(true)
  })

  it('não exige promoção num lance comum', () => {
    const engine = createEngine()
    expect(engine.needsPromotion('e2', 'e4')).toBe(false)
  })

  it('detecta afogamento antes de empate genérico', () => {
    // Rei preto em h8 sem lance legal e sem estar em xeque.
    const engine = createEngine('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(engine.status()).toBe('stalemate')
    expect(engine.isGameOver()).toBe(true)
  })

  it('lança em lance ilegal', () => {
    const engine = createEngine()
    expect(() => engine.move('e2', 'e5')).toThrow()
  })

  it('expõe FEN e histórico em SAN', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    expect(engine.history()).toEqual(['e4'])
    expect(engine.fen()).toContain(' b ')
  })
})

describe('createEngine — isCapture', () => {
  it('reconhece uma captura comum', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('d7', 'd5')
    expect(engine.isCapture('e4', 'd5')).toBe(true)
  })

  it('reconhece en passant como captura mesmo com a casa de destino vazia', () => {
    const engine = createEngine()
    engine.move('e2', 'e4')
    engine.move('a7', 'a6')
    engine.move('e4', 'e5')
    engine.move('d7', 'd5')
    expect(engine.isCapture('e5', 'd6')).toBe(true)
  })

  it('devolve false para um lance quieto', () => {
    const engine = createEngine()
    expect(engine.isCapture('e2', 'e4')).toBe(false)
  })
})
