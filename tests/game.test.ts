import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { createBoard } from '../src/scene/board'
import { createPieceFactory } from '../src/scene/pieces/factory'
import { createRegistry } from '../src/scene/pieces/registry'
import { createEngine } from '../src/rules/engine'
import { createGame } from '../src/game'
import type { Color, PieceType } from '../src/rules/types'

function setup(fen?: string, promptPromotion?: (color: Color) => Promise<PieceType>) {
  const board = createBoard()
  const factory = createPieceFactory()
  const { group, pieces } = factory.createInitialPosition()
  const registry = createRegistry(pieces, group, factory)
  const engine = createEngine(fen)
  const onChange = vi.fn()
  const onTurn = vi.fn()
  const game = createGame({ engine, board, registry, onChange, onTurn, promptPromotion })
  return { board, registry, engine, game, onChange, onTurn }
}

function emissive(board: ReturnType<typeof createBoard>, square: string): number {
  const material = board.squareMesh(square).material as THREE.MeshStandardMaterial
  return material.emissive.getHex()
}

describe('seleção', () => {
  it('seleciona peça do lado da vez e acende os destinos legais', async () => {
    const { game, board } = setup()
    await game.selectSquare('e2')

    expect(game.selected()).toBe('e2')
    expect(emissive(board, 'e2')).not.toBe(0x000000)
    expect(emissive(board, 'e3')).not.toBe(0x000000)
    expect(emissive(board, 'e4')).not.toBe(0x000000)
    expect(emissive(board, 'e5')).toBe(0x000000)
  })

  it('ignora peça do adversário', async () => {
    const { game, board } = setup()
    await game.selectSquare('e7')
    expect(game.selected()).toBeNull()
    expect(emissive(board, 'e7')).toBe(0x000000)
  })

  it('ignora casa vazia', async () => {
    const { game } = setup()
    await game.selectSquare('e4')
    expect(game.selected()).toBeNull()
  })

  it('distingue destino de captura dos demais', async () => {
    const { game, board, engine, registry } = setup()
    // Prepara uma captura possível: 1.e4 d5 e o peão de e4 pode tomar d5.
    await game.selectSquare('e2')
    await game.selectSquare('e4')
    await game.selectSquare('d7')
    await game.selectSquare('d5')
    await game.selectSquare('e4')

    expect(emissive(board, 'd5')).not.toBe(emissive(board, 'e5'))
    expect(engine.turn()).toBe('white')
    expect(registry.at('d5')).not.toBeNull()
  })

  it('destaca o destino do en passant como captura, não como lance comum', async () => {
    const comum = setup()
    await comum.game.selectSquare('e2')
    await comum.game.selectSquare('e4')
    await comum.game.selectSquare('d7')
    await comum.game.selectSquare('d5')
    await comum.game.selectSquare('e4')
    const corCaptura = emissive(comum.board, 'd5')
    const corLanceComum = emissive(comum.board, 'e5')
    expect(corCaptura).not.toBe(corLanceComum)

    // 1.e4 a6 2.e5 d5 — o peão branco em e5 pode capturar en passant em d6;
    // a casa de destino fica vazia, e é justamente o caso que o registro
    // não sabe responder sozinho.
    const enPassant = setup()
    await enPassant.game.selectSquare('e2')
    await enPassant.game.selectSquare('e4')
    await enPassant.game.selectSquare('a7')
    await enPassant.game.selectSquare('a6')
    await enPassant.game.selectSquare('e4')
    await enPassant.game.selectSquare('e5')
    await enPassant.game.selectSquare('d7')
    await enPassant.game.selectSquare('d5')
    await enPassant.game.selectSquare('e5')

    expect(enPassant.registry.at('d6')).toBeNull()
    expect(emissive(enPassant.board, 'd6')).toBe(corCaptura)
    expect(emissive(enPassant.board, 'd6')).not.toBe(corLanceComum)
  })

  it('apaga os destaques ao clicar fora', async () => {
    const { game, board } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('a5')

    expect(game.selected()).toBeNull()
    expect(emissive(board, 'e3')).toBe(0x000000)
  })

  it('troca a seleção ao clicar em outra peça própria', async () => {
    const { game, board } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('d2')

    expect(game.selected()).toBe('d2')
    expect(emissive(board, 'e3')).toBe(0x000000)
    expect(emissive(board, 'd3')).not.toBe(0x000000)
  })

  it('deseleciona ao clicar na própria peça selecionada', async () => {
    const { game, board } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('e2')

    expect(game.selected()).toBeNull()
    expect(emissive(board, 'e4')).toBe(0x000000)
  })
})

describe('execução do lance', () => {
  it('move a peça e passa a vez', async () => {
    const { game, engine, registry, onChange, onTurn } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('e4')

    expect(registry.at('e4')).toMatchObject({ type: 'pawn', color: 'white' })
    expect(registry.at('e2')).toBeNull()
    expect(engine.turn()).toBe('black')
    expect(game.selected()).toBeNull()
    expect(onChange).toHaveBeenCalled()
    expect(onTurn).toHaveBeenLastCalledWith('black')
  })

  it('remove a peça capturada', async () => {
    const { game, registry } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('e4')
    await game.selectSquare('d7')
    await game.selectSquare('d5')
    await game.selectSquare('e4')
    await game.selectSquare('d5')

    expect(registry.at('d5')).toMatchObject({ color: 'white' })
    expect(registry.placement()).toHaveLength(31)
  })

  it('ignora destino ilegal e limpa a seleção', async () => {
    const { game, engine } = setup()
    await game.selectSquare('e2')
    await game.selectSquare('e5')

    expect(engine.turn()).toBe('white')
    expect(game.selected()).toBeNull()
  })

  it('recusa lance depois do fim da partida', async () => {
    // Mate do tolo já consumado: pretas deram mate, brancas não jogam mais.
    const { game, engine } = setup(
      'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3',
    )
    expect(engine.status()).toBe('checkmate')

    await game.selectSquare('e2')
    expect(game.selected()).toBeNull()
  })
})

// A promoção precisa de uma cena montada à mão: `setup()` sempre nasce com as
// 32 peças na posição inicial, e aqui o motor nasce de um FEN esparso.
describe('promoção', () => {
  function setupPromocao(promptPromotion?: (color: Color) => Promise<PieceType>) {
    const board = createBoard()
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
    const game = createGame({ engine, board, registry, promptPromotion })
    return { game, registry, engine }
  }

  it('pergunta qual peça e promove para a escolhida', async () => {
    const prompt = vi.fn(async () => 'knight' as PieceType)
    const { game, registry } = setupPromocao(prompt)

    await game.selectSquare('a7')
    await game.selectSquare('a8')

    expect(prompt).toHaveBeenCalledWith('white')
    expect(registry.at('a8')).toMatchObject({ type: 'knight', color: 'white' })
  })

  it('promove para dama quando não há diálogo injetado', async () => {
    const { game, registry } = setupPromocao()

    await game.selectSquare('a7')
    await game.selectSquare('a8')

    expect(registry.at('a8')).toMatchObject({ type: 'queen', color: 'white' })
  })

  it('não pergunta nada num lance comum', async () => {
    const prompt = vi.fn(async () => 'queen' as PieceType)
    const { game } = setupPromocao(prompt)

    await game.selectSquare('h1')
    await game.selectSquare('g1')

    expect(prompt).not.toHaveBeenCalled()
  })
})

// Provoca a divergência por fora do controlador: remove do registro uma
// peça que o motor ainda considera viva, para que `reconcile` lance dentro
// de `execute()`.
describe('estado fatal', () => {
  it('marca isFatal depois de uma falha de reconcile', async () => {
    const { game, registry } = setup()
    registry.remove('d7')

    await game.selectSquare('e2')
    expect(game.isFatal()).toBe(false)

    await expect(game.selectSquare('e4')).rejects.toThrow(/divergiu/)
    expect(game.isFatal()).toBe(true)
  })

  it('depois da falha, selectSquare não seleciona nem executa mais nada', async () => {
    const { game, registry, engine } = setup()
    registry.remove('d7')

    await game.selectSquare('e2')
    await expect(game.selectSquare('e4')).rejects.toThrow()
    expect(game.isFatal()).toBe(true)

    const selecaoAntes = game.selected()
    const turnoAntes = engine.turn()
    const placementAntes = registry.placement()

    // Tenta selecionar outra peça branca e depois um destino: nada disso
    // pode ter efeito com o jogo travado.
    await game.selectSquare('d2')
    await game.selectSquare('d4')

    expect(game.selected()).toBe(selecaoAntes)
    expect(engine.turn()).toBe(turnoAntes)
    expect(registry.placement()).toEqual(placementAntes)
  })
})
