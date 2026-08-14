# Fase 1 — Regras, seleção e movimento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma partida completa de xadrez jogável hot-seat no navegador — clicar na peça acende os lances legais, clicar no destino executa, a captura remove a peça instantaneamente — até xeque-mate, com roque, en passant e promoção.

**Architecture:** A camada `rules/` envolve `chess.js` atrás de interface própria e devolve, a cada lance, uma **lista de eventos** (`moved`, `captured`, `castled`, `promoted`, `check`). A cena consome esses eventos e aplica a mudança de forma instantânea. A Fase 2 troca esse "aplicar instantâneo" por timelines sem tocar em `rules/`. O motor é a fonte de verdade: aplica o lance primeiro, e a cena é reconciliada contra o FEN dele ao fim de cada lance.

**Tech Stack:** TypeScript (strict) · Vite · Three.js · Vitest · chess.js

**Spec:** `docs/superpowers/specs/2026-08-14-xadrez-3d-batalhas-design.md`

## Global Constraints

- Node ≥ 20. Gerenciador: `npm`.
- TypeScript em `strict: true`. Nenhum `any` implícito, nenhum `@ts-ignore`, nenhum `eslint-disable`, nenhum `.skip`.
- **`src/rules/` e `src/director/` nunca importam `three`.** `tests/architecture.test.ts` já falha se isso for violado — não desative nem afrouxe esse teste.
- Unidade de mundo: 1 casa = 1 unidade. Topo do tabuleiro em `y = 0`; peças assentam com a base em `y = 0`.
- Coordenadas: coluna `a`→`h` em +X; fileira `1`→`8` em −Z; `a1 = (−3.5, 0, +3.5)`. Brancas do lado +Z.
- Testes rodam em ambiente Node, sem WebGL. **Nunca instanciar `WebGLRenderer` em teste.** Geometria, materiais, `Raycaster` e `Object3D` do Three.js funcionam sem contexto gráfico.
- **O motor de regras é a fonte de verdade.** A cena nunca decide legalidade; a UI nunca guarda estado de jogo paralelo ao motor.
- Commits em Conventional Commits, terminando com `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.

## O que a Fase 0 deixou pronto (não reimplementar)

| Módulo | Exporta |
|---|---|
| `src/rules/types.ts` | `File`, `Rank`, `Square = string`, `PieceType`, `Color`, `FILES`, `RANKS` |
| `src/rules/squares.ts` | `ALL_SQUARES`, `isSquare(v)` |
| `src/scene/coords.ts` | `squareToWorld(square) => {x, z}`, `worldToSquare(x, z) => Square \| null` |
| `src/scene/board.ts` | `createBoard() => Board`; `Board = { group, squareMesh(sq), setHighlight(sq, kind), clearHighlights() }`; `HighlightKind = 'selected' \| 'move' \| 'capture'`; cada casa tem `mesh.userData.square` |
| `src/scene/camera.ts` | `createCameraRig(camera, canvas) => { controls, faceSide(color), update(dt) }` |
| `src/scene/lighting.ts` | `createLighting() => THREE.Group` |
| `src/scene/pieces/factory.ts` | `createPieceFactory() => { create(type, color, square), createInitialPosition() }`; `PieceObject = { root, type, color, square }`; `INITIAL_POSITION` |
| `src/app.ts` | `createApp(canvas) => { scene, camera, renderer, onFrame(cb), start() }` |

## Fatos verificados da API do chess.js (v1.x)

Não descubra isso por tentativa e erro — já foi conferido na documentação oficial:

- `new Chess(fen?)` — sem argumento, posição inicial.
- `chess.move({ from, to, promotion })` **lança `Error`** em lance ilegal; não devolve `null`. O retorno é um objeto `Move`.
- `Move` tem os campos `color` (`'w'`/`'b'`), `from`, `to`, `piece`, `captured`, `promotion`, `san`, `lan`, `before`, `after`. `captured` e `promotion` só existem quando aplicáveis, e usam letra minúscula (`pnbrqk`).
- `Move` tem os métodos `.isCapture()`, `.isEnPassant()`, `.isBigPawn()`, `.isPromotion()`, `.isKingsideCastle()`, `.isQueensideCastle()`.
- `chess.moves({ square, verbose: true })` devolve os `Move` legais a partir daquela casa. Numa promoção, saem **quatro** lances para a mesma casa de destino (um por peça).
- Estado: `chess.turn()` (`'w'`/`'b'`), `chess.isCheck()`, `chess.isCheckmate()`, `chess.isStalemate()`, `chess.isDraw()`, `chess.isGameOver()`, `chess.fen()`, `chess.history()`.
- `isDraw()` é verdadeiro também em afogamento — por isso `status()` testa afogamento **antes** de empate.

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/rules/events.ts` | união `GameEvent` — o contrato entre regras e cena |
| `src/rules/engine.ts` | `chess.js` atrás de interface própria; converte lance em eventos |
| `src/rules/fen.ts` | `parseFenPlacement(fen)` — leitura pura do campo de peças do FEN |
| `src/scene/pieces/registry.ts` | quem está em qual casa; move, remove, promove; mesh → peça |
| `src/scene/picking.ts` | raycast: coordenada normalizada → casa |
| `src/scene/apply.ts` | aplica eventos à cena, instantaneamente (Fase 2 substitui por timelines) |
| `src/scene/reconcile.ts` | compara cena com o FEN do motor e **lança** se divergirem |
| `src/game.ts` | controlador: seleção, destaques, execução do lance, giro de turno |
| `src/ui/format.ts` | formatação pura de status e lista de lances |
| `src/ui/hud.ts` | DOM sobre o canvas: vez, xeque, lances, capturadas |
| `src/ui/promotion.ts` | diálogo de promoção |

---

### Task 1: Motor de regras — consulta

**Files:**
- Create: `src/rules/events.ts`, `src/rules/engine.ts`
- Modify: `package.json` (dependência `chess.js`)
- Test: `tests/engine.test.ts`

**Interfaces:**
- Consumes: `Square`, `PieceType`, `Color` de `src/rules/types.ts`
- Produces:
  - `type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'`
  - `createEngine(fen?: string): GameEngine`
  - `interface GameEngine { turn(): Color; status(): GameStatus; isGameOver(): boolean; legalTargets(from: Square): Square[]; needsPromotion(from: Square, to: Square): boolean; move(from: Square, to: Square, promotion?: PieceType): GameEvent[]; fen(): string; history(): string[] }`
  - `GameEvent` (definido em `events.ts`, usado a partir da Task 2)

- [ ] **Step 1: Instalar o chess.js**

```bash
npm install chess.js
```

- [ ] **Step 2: Escrever o teste que falha**

`tests/engine.test.ts`:

```ts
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
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx vitest run tests/engine.test.ts`
Esperado: FAIL — "Failed to resolve import '../src/rules/engine'".

- [ ] **Step 4: Criar `src/rules/events.ts`**

Todos os eventos já entram aqui, porque a Task 2 os emite e a união precisa estar fechada desde o começo.

```ts
import type { Color, PieceType, Square } from './types'

/**
 * O que aconteceu num lance. É o contrato entre a camada de regras e a cena:
 * `rules/` produz, `scene/` (Fase 1) e `director/` (Fase 2) consomem.
 */
export type GameEvent =
  | {
      kind: 'moved'
      piece: PieceType
      color: Color
      from: Square
      to: Square
    }
  | {
      kind: 'captured'
      attacker: PieceType
      attackerColor: Color
      defender: PieceType
      defenderColor: Color
      from: Square
      to: Square
      /**
       * Onde está a peça capturada. Difere de `to` no en passant:
       * o peão que captura vai para a casa vazia atrás do defensor.
       */
      capturedAt: Square
    }
  | {
      kind: 'castled'
      color: Color
      kingFrom: Square
      kingTo: Square
      rookFrom: Square
      rookTo: Square
    }
  | {
      kind: 'promoted'
      color: Color
      square: Square
      to: PieceType
    }
  | {
      kind: 'check'
      /** Cor de quem ESTÁ em xeque — o lado que vai jogar agora. */
      color: Color
      mate: boolean
    }
```

- [ ] **Step 5: Criar `src/rules/engine.ts`**

```ts
import { Chess, type Move } from 'chess.js'
import type { Color, PieceType, Square } from './types'
import { isSquare } from './squares'
import type { GameEvent } from './events'

export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'

const PIECE_BY_CODE: Record<string, PieceType> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

const CODE_BY_PIECE: Record<PieceType, string> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
}

function colorOf(code: string): Color {
  return code === 'w' ? 'white' : 'black'
}

function pieceOf(code: string): PieceType {
  const piece = PIECE_BY_CODE[code]
  if (!piece) throw new Error(`código de peça desconhecido: ${code}`)
  return piece
}

export interface GameEngine {
  turn(): Color
  status(): GameStatus
  isGameOver(): boolean
  /** Casas de destino legais a partir de `from`, sem repetição. */
  legalTargets(from: Square): Square[]
  /** Se este lance obriga a escolher uma peça de promoção. */
  needsPromotion(from: Square, to: Square): boolean
  /** Executa o lance e devolve o que aconteceu. Lança se for ilegal. */
  move(from: Square, to: Square, promotion?: PieceType): GameEvent[]
  fen(): string
  history(): string[]
}

export function createEngine(fen?: string): GameEngine {
  const chess = fen ? new Chess(fen) : new Chess()

  function movesFrom(from: Square): Move[] {
    // A guarda evita depender do comportamento do chess.js para casa inválida:
    // casa vazia ou do adversário devolve lista vazia, que é o que queremos.
    if (!isSquare(from)) return []
    return chess.moves({ square: from, verbose: true }) as Move[]
  }

  function turn(): Color {
    return colorOf(chess.turn())
  }

  function status(): GameStatus {
    if (chess.isCheckmate()) return 'checkmate'
    // Afogamento antes de empate: isDraw() do chess.js também cobre afogamento.
    if (chess.isStalemate()) return 'stalemate'
    if (chess.isDraw()) return 'draw'
    if (chess.isCheck()) return 'check'
    return 'playing'
  }

  function eventsFor(move: Move): GameEvent[] {
    const events: GameEvent[] = []
    const color = colorOf(move.color)
    const piece = pieceOf(move.piece)

    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rank = color === 'white' ? '1' : '8'
      const kingside = move.isKingsideCastle()
      events.push({
        kind: 'castled',
        color,
        kingFrom: move.from,
        kingTo: move.to,
        rookFrom: `${kingside ? 'h' : 'a'}${rank}`,
        rookTo: `${kingside ? 'f' : 'd'}${rank}`,
      })
    } else if (move.captured) {
      // No en passant a peça capturada não está na casa de destino, e sim
      // na coluna do destino com a fileira de origem.
      const capturedAt = move.isEnPassant() ? `${move.to[0]}${move.from[1]}` : move.to
      events.push({
        kind: 'captured',
        attacker: piece,
        attackerColor: color,
        defender: pieceOf(move.captured),
        defenderColor: color === 'white' ? 'black' : 'white',
        from: move.from,
        to: move.to,
        capturedAt,
      })
    } else {
      events.push({ kind: 'moved', piece, color, from: move.from, to: move.to })
    }

    if (move.promotion) {
      events.push({
        kind: 'promoted',
        color,
        square: move.to,
        to: pieceOf(move.promotion),
      })
    }

    // Depois do lance, quem está para jogar é justamente quem pode estar em xeque.
    if (chess.isCheck()) {
      events.push({ kind: 'check', color: turn(), mate: chess.isCheckmate() })
    }

    return events
  }

  return {
    turn,
    status,
    isGameOver: () => chess.isGameOver(),
    legalTargets: (from) => [...new Set(movesFrom(from).map((m) => m.to))],
    needsPromotion: (from, to) =>
      movesFrom(from).some((m) => m.to === to && m.isPromotion()),
    move(from, to, promotion) {
      const move = chess.move({
        from,
        to,
        promotion: promotion ? CODE_BY_PIECE[promotion] : undefined,
      }) as Move
      return eventsFor(move)
    },
    fen: () => chess.fen(),
    history: () => chess.history(),
  }
}
```

- [ ] **Step 6: Rodar e ver passar**

Run: `npx vitest run tests/engine.test.ts`
Esperado: PASS, 11 testes.

- [ ] **Step 7: Confirmar que a fronteira arquitetural continua de pé**

Run: `npx vitest run tests/architecture.test.ts && npm run typecheck`
Esperado: PASS — `rules/engine.ts` importa `chess.js`, nunca `three`.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json src/rules/events.ts src/rules/engine.ts tests/engine.test.ts
git commit -m "feat(rules): motor de regras sobre chess.js com consulta de lances legais"
```

---

### Task 2: Motor de regras — eventos de lance

**Files:**
- Test: `tests/engine-events.test.ts`

**Interfaces:**
- Consumes: `createEngine`, `GameEvent`
- Produces: nada novo — esta tarefa **verifica** que `move()` emite os eventos certos. O código já foi escrito na Task 1; aqui ele é submetido aos casos de canto que decidem se a Fase 2 vai funcionar.

Esta tarefa é deliberadamente só de teste. O motivo: os eventos são o contrato de que a camada de animação depende, e um `capturedAt` errado no en passant só apareceria como uma peça fantasma no tabuleiro, três fases adiante. Se algum teste falhar, corrija `src/rules/engine.ts`.

- [ ] **Step 1: Escrever o teste**

`tests/engine-events.test.ts`:

```ts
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
    expect(events[0]).toMatchObject({
      kind: 'captured',
      to: 'd6',
      capturedAt: 'd5',
      defender: 'pawn',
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
```

- [ ] **Step 2: Rodar**

Run: `npx vitest run tests/engine-events.test.ts`
Esperado: PASS, 10 testes. Se algum falhar, o defeito está em `eventsFor()` de `src/rules/engine.ts` — corrija lá, nunca afrouxando a asserção.

- [ ] **Step 3: Commit**

```bash
git add tests/engine-events.test.ts
git commit -m "test(rules): cobre eventos de captura, en passant, roque, promoção e xeque"
```

---

### Task 3: Registro de peças da cena

**Files:**
- Create: `src/scene/pieces/registry.ts`
- Modify: `src/scene/pieces/factory.ts`
- Test: `tests/registry.test.ts`

**Interfaces:**
- Consumes: `PieceObject`, `PieceFactory`, `createPieceFactory`, `squareToWorld`
- Produces:
  - `createRegistry(pieces: PieceObject[], group: THREE.Group, factory: PieceFactory): PieceRegistry`
  - `interface PieceRegistry { at(square: Square): PieceObject | null; forObject(object: THREE.Object3D): PieceObject | null; move(from: Square, to: Square): void; remove(square: Square): PieceObject; promote(square: Square, type: PieceType): PieceObject; placement(): Array<{ square: Square; type: PieceType; color: Color }> }`
- `factory.create()` passa a gravar `root.userData.piece` com o próprio `PieceObject`, para o raycast conseguir voltar do mesh à peça.

- [ ] **Step 1: Escrever o teste que falha**

`tests/registry.test.ts`:

```ts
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/registry.test.ts`
Esperado: FAIL — módulo `registry` não existe.

- [ ] **Step 3: Gravar a peça no `userData` do root, em `src/scene/pieces/factory.ts`**

Dentro de `create()`, imediatamente antes do `return`, trocar

```ts
    return { root, type, color, square }
```

por

```ts
    const piece: PieceObject = { root, type, color, square }
    // O raycast acerta o mesh filho; é por aqui que ele volta à peça.
    root.userData.piece = piece
    return piece
```

- [ ] **Step 4: Criar `src/scene/pieces/registry.ts`**

```ts
import * as THREE from 'three'
import type { PieceFactory, PieceObject } from './factory'
import { squareToWorld } from '../coords'
import type { Color, PieceType, Square } from '../../rules/types'

export interface PieceRegistry {
  /** Peça naquela casa, ou `null` se estiver vazia. */
  at(square: Square): PieceObject | null
  /** Sobe a hierarquia a partir de um objeto atingido pelo raycast. */
  forObject(object: THREE.Object3D): PieceObject | null
  move(from: Square, to: Square): void
  remove(square: Square): PieceObject
  /** Troca a peça da casa por outra do mesmo lado. Devolve a nova. */
  promote(square: Square, type: PieceType): PieceObject
  placement(): Array<{ square: Square; type: PieceType; color: Color }>
}

export function createRegistry(
  pieces: PieceObject[],
  group: THREE.Group,
  factory: PieceFactory,
): PieceRegistry {
  const bySquare = new Map<Square, PieceObject>()
  for (const piece of pieces) bySquare.set(piece.square, piece)

  function at(square: Square): PieceObject | null {
    return bySquare.get(square) ?? null
  }

  function require(square: Square): PieceObject {
    const piece = bySquare.get(square)
    if (!piece) throw new Error(`nenhuma peça em ${square}`)
    return piece
  }

  function forObject(object: THREE.Object3D): PieceObject | null {
    let current: THREE.Object3D | null = object
    while (current) {
      const piece = current.userData.piece as PieceObject | undefined
      // Só conta se ainda estiver no tabuleiro: peça capturada sai do índice.
      if (piece && bySquare.get(piece.square) === piece) return piece
      current = current.parent
    }
    return null
  }

  function place(piece: PieceObject, square: Square): void {
    const { x, z } = squareToWorld(square)
    piece.root.position.set(x, 0, z)
    piece.square = square
    piece.root.name = `piece:${piece.color}:${piece.type}:${square}`
    bySquare.set(square, piece)
  }

  return {
    at,
    forObject,

    move(from, to) {
      const piece = require(from)
      if (bySquare.has(to)) {
        // Falha alto: capturar é remover primeiro. Empilhar duas peças na
        // mesma casa corromperia o índice em silêncio.
        throw new Error(`casa ${to} ocupada — remova a peça capturada antes de mover`)
      }
      bySquare.delete(from)
      place(piece, to)
    },

    remove(square) {
      const piece = require(square)
      bySquare.delete(square)
      group.remove(piece.root)
      return piece
    },

    promote(square, type) {
      const antiga = require(square)
      bySquare.delete(square)
      group.remove(antiga.root)

      const nova = factory.create(type, antiga.color, square)
      group.add(nova.root)
      bySquare.set(square, nova)
      return nova
    },

    placement() {
      return [...bySquare.values()].map(({ square, type, color }) => ({
        square,
        type,
        color,
      }))
    },
  }
}
```

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/registry.test.ts && npm run typecheck`
Esperado: PASS, 10 testes, typecheck limpo.

- [ ] **Step 6: Commit**

```bash
git add src/scene/pieces/registry.ts src/scene/pieces/factory.ts tests/registry.test.ts
git commit -m "feat(scene): registro de peças com busca por casa e por objeto"
```

---

### Task 4: Raycast — do clique à casa

**Files:**
- Create: `src/scene/picking.ts`
- Test: `tests/picking.test.ts`

**Interfaces:**
- Consumes: `Board`, `PieceRegistry`
- Produces:
  - `toNDC(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): { x: number; y: number }`
  - `createPicker(camera: THREE.Camera, board: Board, registry: PieceRegistry, pieceGroup: THREE.Object3D): Picker`
  - `interface Picker { pickNDC(x: number, y: number): Square | null }`

A conversão de pixel para coordenada normalizada fica separada do raycast de propósito: assim o raycast é testável sem DOM e sem WebGL, com uma câmera de verdade e as malhas de verdade.

- [ ] **Step 1: Escrever o teste que falha**

`tests/picking.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createBoard } from '../src/scene/board'
import { createPieceFactory } from '../src/scene/pieces/factory'
import { createRegistry } from '../src/scene/pieces/registry'
import { createPicker, toNDC } from '../src/scene/picking'
import { squareToWorld } from '../src/scene/coords'

function setup() {
  const board = createBoard()
  const factory = createPieceFactory()
  const { group, pieces } = factory.createInitialPosition()
  const registry = createRegistry(pieces, group, factory)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  camera.position.set(0, 12, 0.001)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()

  return { board, group, registry, camera, picker: createPicker(camera, board, registry, group) }
}

/** Coordenada normalizada correspondente ao centro de uma casa. */
function ndcOfSquare(camera: THREE.Camera, square: string, y = 0): { x: number; y: number } {
  const { x, z } = squareToWorld(square)
  const projected = new THREE.Vector3(x, y, z).project(camera)
  return { x: projected.x, y: projected.y }
}

describe('toNDC', () => {
  const rect = { left: 100, top: 50, width: 800, height: 400 }

  it('põe o centro do canvas na origem', () => {
    expect(toNDC(500, 250, rect)).toEqual({ x: 0, y: 0 })
  })

  it('põe o canto superior esquerdo em (-1, 1)', () => {
    expect(toNDC(100, 50, rect)).toEqual({ x: -1, y: 1 })
  })

  it('põe o canto inferior direito em (1, -1)', () => {
    expect(toNDC(900, 450, rect)).toEqual({ x: 1, y: -1 })
  })
})

describe('createPicker', () => {
  it('acerta uma casa vazia', () => {
    const { picker, camera } = setup()
    const ndc = ndcOfSquare(camera, 'e4')
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('e4')
  })

  it('acerta a casa de uma peça quando o raio bate na peça', () => {
    const { picker, camera } = setup()
    const ndc = ndcOfSquare(camera, 'd1', 0.3)
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('d1')
  })

  it('acerta casas dos dois lados do tabuleiro', () => {
    const { picker, camera } = setup()
    for (const square of ['a1', 'h1', 'a8', 'h8', 'd5']) {
      const ndc = ndcOfSquare(camera, square)
      expect(picker.pickNDC(ndc.x, ndc.y), square).toBe(square)
    }
  })

  it('devolve null fora do tabuleiro', () => {
    const { picker } = setup()
    expect(picker.pickNDC(-0.999, 0.999)).toBeNull()
  })

  it('cai para a casa quando a peça daquela casa foi removida', () => {
    // O root da peça capturada sai do grafo, mas o `userData.piece` continua
    // existindo nela: o registro é quem decide que ela não conta mais.
    const { picker, camera, registry } = setup()
    registry.remove('d1')
    const ndc = ndcOfSquare(camera, 'd1')
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('d1')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/picking.test.ts`
Esperado: FAIL — módulo `picking` não existe.

- [ ] **Step 3: Criar `src/scene/picking.ts`**

```ts
import * as THREE from 'three'
import type { Board } from './board'
import type { PieceRegistry } from './pieces/registry'
import type { Square } from '../rules/types'

export interface Picker {
  /** Casa sob a coordenada normalizada (−1..1 em cada eixo), ou `null`. */
  pickNDC(x: number, y: number): Square | null
}

/** Converte pixel de tela em coordenada normalizada de dispositivo. */
export function toNDC(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  }
}

export function createPicker(
  camera: THREE.Camera,
  board: Board,
  registry: PieceRegistry,
  pieceGroup: THREE.Object3D,
): Picker {
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  return {
    pickNDC(x, y) {
      pointer.set(x, y)
      raycaster.setFromCamera(pointer, camera)

      // As peças entram primeiro só por clareza; o raycaster ordena por
      // distância, então quem estiver na frente vence de qualquer forma.
      const hits = raycaster.intersectObjects([pieceGroup, board.group], true)

      for (const hit of hits) {
        const piece = registry.forObject(hit.object)
        if (piece) return piece.square

        const square = hit.object.userData.square as Square | undefined
        if (square) return square
      }
      return null
    },
  }
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/picking.test.ts && npm run typecheck`
Esperado: PASS, 8 testes.

- [ ] **Step 5: Commit**

```bash
git add src/scene/picking.ts tests/picking.test.ts
git commit -m "feat(scene): raycast de coordenada normalizada para casa do tabuleiro"
```

---

### Task 5: Aplicar eventos à cena e reconciliar

**Files:**
- Create: `src/rules/fen.ts`, `src/scene/apply.ts`, `src/scene/reconcile.ts`
- Test: `tests/fen.test.ts`, `tests/apply.test.ts`

**Interfaces:**
- Consumes: `GameEvent`, `PieceRegistry`, `createEngine`
- Produces:
  - `parseFenPlacement(fen: string): Array<{ square: Square; type: PieceType; color: Color }>`
  - `applyEvents(events: GameEvent[], registry: PieceRegistry): void`
  - `reconcile(registry: PieceRegistry, fen: string): void` — **lança** se cena e motor divergirem

`applyEvents` é o ponto que a Fase 2 substitui: no lugar de mudar a cena na hora, o diretor produzirá timelines. A assinatura foi escolhida para que essa troca seja local.

- [ ] **Step 1: Escrever o teste de FEN**

`tests/fen.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { parseFenPlacement } from '../src/rules/fen'

const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('parseFenPlacement', () => {
  it('lê as 32 peças da posição inicial', () => {
    expect(parseFenPlacement(INICIAL)).toHaveLength(32)
  })

  it('põe maiúsculas como brancas e minúsculas como pretas', () => {
    const placement = parseFenPlacement(INICIAL)
    expect(placement).toContainEqual({ square: 'e1', type: 'king', color: 'white' })
    expect(placement).toContainEqual({ square: 'd8', type: 'queen', color: 'black' })
    expect(placement).toContainEqual({ square: 'a2', type: 'pawn', color: 'white' })
  })

  it('expande os dígitos de casas vazias', () => {
    const placement = parseFenPlacement('8/8/8/4P3/8/8/8/8 w - - 0 1')
    expect(placement).toEqual([{ square: 'e5', type: 'pawn', color: 'white' }])
  })

  it('lê a primeira fileira do FEN como a oitava do tabuleiro', () => {
    const placement = parseFenPlacement('R7/8/8/8/8/8/8/7r w - - 0 1')
    expect(placement).toContainEqual({ square: 'a8', type: 'rook', color: 'white' })
    expect(placement).toContainEqual({ square: 'h1', type: 'rook', color: 'black' })
  })

  it('lança em FEN com número errado de fileiras', () => {
    expect(() => parseFenPlacement('8/8/8 w - - 0 1')).toThrow()
  })

  it('lança em letra de peça desconhecida', () => {
    expect(() => parseFenPlacement('xnbqkbnr/8/8/8/8/8/8/8 w - - 0 1')).toThrow()
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/fen.test.ts`
Esperado: FAIL — módulo `fen` não existe.

- [ ] **Step 3: Criar `src/rules/fen.ts`**

```ts
import { FILES, type Color, type PieceType, type Square } from './types'

const PIECE_BY_LETTER: Record<string, PieceType> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export interface Placement {
  square: Square
  type: PieceType
  color: Color
}

/**
 * Lê apenas o campo de peças do FEN (o primeiro). Puro: não conhece `three`
 * nem regras — serve para conferir a cena contra o motor.
 */
export function parseFenPlacement(fen: string): Placement[] {
  const ranks = fen.split(' ')[0].split('/')
  if (ranks.length !== 8) {
    throw new Error(`FEN com ${ranks.length} fileiras, esperava 8: ${fen}`)
  }

  const placement: Placement[] = []

  ranks.forEach((row, rowIndex) => {
    // A primeira fileira do FEN é a oitava do tabuleiro.
    const rank = 8 - rowIndex
    let fileIndex = 0

    for (const char of row) {
      if (char >= '1' && char <= '8') {
        fileIndex += Number(char)
        continue
      }
      const type = PIECE_BY_LETTER[char.toLowerCase()]
      if (!type) throw new Error(`letra de peça desconhecida no FEN: ${char}`)
      if (fileIndex > 7) throw new Error(`fileira ${rank} excede 8 colunas: ${row}`)

      placement.push({
        square: `${FILES[fileIndex]}${rank}`,
        type,
        color: char === char.toUpperCase() ? 'white' : 'black',
      })
      fileIndex += 1
    }
  })

  return placement
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/fen.test.ts`
Esperado: PASS, 6 testes.

- [ ] **Step 5: Escrever o teste de aplicação e reconciliação**

`tests/apply.test.ts`:

```ts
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
```

- [ ] **Step 6: Rodar e ver falhar**

Run: `npx vitest run tests/apply.test.ts`
Esperado: FAIL — módulos `apply` e `reconcile` não existem.

- [ ] **Step 7: Criar `src/scene/apply.ts`**

```ts
import type { GameEvent } from '../rules/events'
import type { PieceRegistry } from './pieces/registry'

/**
 * Reflete os eventos de um lance na cena, imediatamente.
 *
 * A Fase 2 substitui esta função por timelines do diretor; a assinatura
 * existe para que a troca seja local. A ordem importa: numa captura, a peça
 * defensora sai ANTES de o atacante ocupar a casa.
 */
export function applyEvents(events: GameEvent[], registry: PieceRegistry): void {
  for (const event of events) {
    switch (event.kind) {
      case 'moved':
        registry.move(event.from, event.to)
        break

      case 'captured':
        registry.remove(event.capturedAt)
        registry.move(event.from, event.to)
        break

      case 'castled':
        registry.move(event.kingFrom, event.kingTo)
        registry.move(event.rookFrom, event.rookTo)
        break

      case 'promoted':
        registry.promote(event.square, event.to)
        break

      case 'check':
        // Não muda a cena; a UI é que reage.
        break
    }
  }
}
```

- [ ] **Step 8: Criar `src/scene/reconcile.ts`**

```ts
import { parseFenPlacement } from '../rules/fen'
import type { PieceRegistry } from './pieces/registry'
import type { Square } from '../rules/types'

function key(p: { type: string; color: string }): string {
  return `${p.color} ${p.type}`
}

/**
 * Compara a cena com o FEN do motor e LANÇA se divergirem.
 *
 * Divergência entre estado lógico e visual é o bug clássico deste tipo de
 * jogo e é silencioso: a partida continua legal enquanto a tela mente.
 * Falhar alto aqui é deliberado.
 */
export function reconcile(registry: PieceRegistry, fen: string): void {
  const esperado = new Map<Square, string>()
  for (const p of parseFenPlacement(fen)) esperado.set(p.square, key(p))

  const atual = new Map<Square, string>()
  for (const p of registry.placement()) atual.set(p.square, key(p))

  const problemas: string[] = []

  for (const [square, valor] of esperado) {
    const encontrado = atual.get(square)
    if (!encontrado) problemas.push(`${square}: esperava ${valor}, cena vazia`)
    else if (encontrado !== valor) {
      problemas.push(`${square}: esperava ${valor}, cena tem ${encontrado}`)
    }
  }

  for (const [square, valor] of atual) {
    if (!esperado.has(square)) {
      problemas.push(`${square}: cena tem ${valor}, motor diz vazio`)
    }
  }

  if (problemas.length > 0) {
    throw new Error(`cena divergiu do motor:\n  ${problemas.join('\n  ')}`)
  }
}
```

- [ ] **Step 9: Rodar e ver passar**

Run: `npx vitest run tests/apply.test.ts && npm run typecheck`
Esperado: PASS, 9 testes.

- [ ] **Step 10: Commit**

```bash
git add src/rules/fen.ts src/scene/apply.ts src/scene/reconcile.ts tests/fen.test.ts tests/apply.test.ts
git commit -m "feat(scene): aplica eventos de lance e reconcilia a cena com o motor"
```

---

### Task 6: Controlador do jogo e partida jogável

**Files:**
- Create: `src/game.ts`
- Modify: `src/main.ts`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `GameEngine`, `Board`, `PieceRegistry`, `applyEvents`, `reconcile`, `createCameraRig`
- Produces:
  - `createGame(deps: GameDeps): Game`
  - `interface GameDeps { engine: GameEngine; board: Board; registry: PieceRegistry; onChange?: () => void; onTurn?: (color: Color) => void; promptPromotion?: (color: Color) => Promise<PieceType> }`
  - `interface Game { selectSquare(square: Square | null): Promise<void>; selected(): Square | null; isBusy(): boolean }`

O controlador fala em **casas**, não em pixels — é o que o torna testável sem DOM. `main.ts` converte clique em casa pelo `Picker` e repassa.

- [ ] **Step 1: Escrever o teste que falha**

`tests/game.test.ts`:

```ts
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/game.test.ts`
Esperado: FAIL — módulo `game` não existe.

- [ ] **Step 3: Criar `src/game.ts`**

```ts
import type { Board } from './scene/board'
import type { PieceRegistry } from './scene/pieces/registry'
import type { GameEngine } from './rules/engine'
import { applyEvents } from './scene/apply'
import { reconcile } from './scene/reconcile'
import type { Color, PieceType, Square } from './rules/types'

export interface GameDeps {
  engine: GameEngine
  board: Board
  registry: PieceRegistry
  /** Chamado depois de todo lance aplicado — a UI se redesenha aqui. */
  onChange?: () => void
  /** Chamado com a cor de quem passa a jogar — a câmera gira aqui. */
  onTurn?: (color: Color) => void
  /** Escolha da peça de promoção. Sem isto, promove para dama. */
  promptPromotion?: (color: Color) => Promise<PieceType>
}

export interface Game {
  selectSquare(square: Square | null): Promise<void>
  selected(): Square | null
  isBusy(): boolean
}

export function createGame(deps: GameDeps): Game {
  const { engine, board, registry, onChange, onTurn, promptPromotion } = deps

  let selected: Square | null = null
  let busy = false

  function clearSelection(): void {
    selected = null
    board.clearHighlights()
  }

  function select(square: Square): void {
    board.clearHighlights()
    selected = square
    board.setHighlight(square, 'selected')
    for (const target of engine.legalTargets(square)) {
      board.setHighlight(target, registry.at(target) ? 'capture' : 'move')
    }
  }

  async function execute(from: Square, to: Square): Promise<void> {
    let promotion: PieceType | undefined
    if (engine.needsPromotion(from, to)) {
      promotion = promptPromotion ? await promptPromotion(engine.turn()) : 'queen'
    }

    applyEvents(engine.move(from, to, promotion), registry)
    // Trava barata: se cena e motor divergirem, quebra aqui e não três
    // lances adiante, quando a causa já for irrecuperável.
    reconcile(registry, engine.fen())

    clearSelection()
    onChange?.()
    onTurn?.(engine.turn())
  }

  return {
    selected: () => selected,
    isBusy: () => busy,

    async selectSquare(square) {
      // A trava existe para a Fase 2, quando o lance passa a durar segundos.
      if (busy || engine.isGameOver()) return

      if (square === null) {
        clearSelection()
        return
      }

      if (selected === null) {
        const piece = registry.at(square)
        if (piece && piece.color === engine.turn()) select(square)
        return
      }

      if (square === selected) {
        clearSelection()
        return
      }

      if (engine.legalTargets(selected).includes(square)) {
        busy = true
        try {
          await execute(selected, square)
        } finally {
          busy = false
        }
        return
      }

      // Clicar em outra peça própria troca a seleção; qualquer outra coisa limpa.
      const piece = registry.at(square)
      if (piece && piece.color === engine.turn()) select(square)
      else clearSelection()
    },
  }
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/game.test.ts && npm run typecheck`
Esperado: PASS.

- [ ] **Step 5: Ligar tudo em `src/main.ts`**

Substituir o conteúdo inteiro:

```ts
import { createApp } from './app'
import { createBoard } from './scene/board'
import { createLighting } from './scene/lighting'
import { createCameraRig } from './scene/camera'
import { createPieceFactory } from './scene/pieces/factory'
import { createRegistry } from './scene/pieces/registry'
import { createPicker, toNDC } from './scene/picking'
import { createEngine } from './rules/engine'
import { createGame } from './game'

const canvas = document.querySelector<HTMLCanvasElement>('#app')
if (!canvas) throw new Error('canvas #app não encontrado')

const app = createApp(canvas)
app.scene.add(createLighting())

const board = createBoard()
app.scene.add(board.group)

const factory = createPieceFactory()
const { group: pieceGroup, pieces } = factory.createInitialPosition()
app.scene.add(pieceGroup)

const registry = createRegistry(pieces, pieceGroup, factory)
const engine = createEngine()

const rig = createCameraRig(app.camera, canvas)
app.onFrame((dt) => rig.update(dt))

const game = createGame({
  engine,
  board,
  registry,
  onTurn: (color) => rig.faceSide(color),
})

const picker = createPicker(app.camera, board, registry, pieceGroup)

// Só conta como clique se o ponteiro não arrastou: arrastar é orbitar.
let downX = 0
let downY = 0

canvas.addEventListener('pointerdown', (event) => {
  downX = event.clientX
  downY = event.clientY
})

canvas.addEventListener('pointerup', (event) => {
  const arrastou = Math.hypot(event.clientX - downX, event.clientY - downY) > 5
  if (arrastou) return

  const ndc = toNDC(event.clientX, event.clientY, canvas.getBoundingClientRect())
  void game.selectSquare(picker.pickNDC(ndc.x, ndc.y))
})

app.start()
```

- [ ] **Step 6: Verificar a partida no navegador**

Run: `npm run dev`

Conferir, nesta ordem:
- clicar num peão branco acende a casa dele e os destinos; clicar numa peça preta não faz nada;
- clicar num destino move a peça e a câmera gira para o lado das pretas;
- arrastar o mouse orbita **sem** selecionar nada;
- capturar remove a peça do tabuleiro;
- roque move rei e torre juntos;
- promover um peão o transforma em dama;
- dar mate trava novos lances.

- [ ] **Step 7: Commit**

```bash
git add src/game.ts src/main.ts tests/game.test.ts
git commit -m "feat: partida hot-seat jogável com seleção, destaques e movimento"
```

---

### Task 7: HUD — vez, estado e lista de lances

**Files:**
- Create: `src/ui/format.ts`, `src/ui/hud.ts`
- Modify: `index.html`, `src/main.ts`
- Test: `tests/format.test.ts`

**Interfaces:**
- Consumes: `GameStatus`, `Color`, `PieceType`
- Produces:
  - `formatTurn(color: Color, status: GameStatus): string`
  - `formatMoveList(history: string[]): Array<{ number: number; white: string; black: string | null }>`
  - `formatCaptured(placement: Array<{ type: PieceType; color: Color }>): Record<Color, PieceType[]>`
  - `createHud(container: HTMLElement): { update(state: HudState): void }`
  - `interface HudState { turn: Color; status: GameStatus; history: string[]; placement: Array<{ type: PieceType; color: Color }> }`

A formatação é pura e testada; o DOM é fino e não testado — mesma política da camada de cena.

- [ ] **Step 1: Escrever o teste que falha**

`tests/format.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { formatTurn, formatMoveList, formatCaptured } from '../src/ui/format'

describe('formatTurn', () => {
  it('anuncia de quem é a vez', () => {
    expect(formatTurn('white', 'playing')).toBe('Vez das brancas')
    expect(formatTurn('black', 'playing')).toBe('Vez das pretas')
  })

  it('avisa xeque sem esconder de quem é a vez', () => {
    expect(formatTurn('black', 'check')).toBe('Vez das pretas — xeque')
  })

  it('anuncia o fim da partida', () => {
    expect(formatTurn('black', 'checkmate')).toBe('Xeque-mate — brancas vencem')
    expect(formatTurn('white', 'checkmate')).toBe('Xeque-mate — pretas vencem')
    expect(formatTurn('white', 'stalemate')).toBe('Empate por afogamento')
    expect(formatTurn('white', 'draw')).toBe('Empate')
  })
})

describe('formatMoveList', () => {
  it('agrupa os lances em pares numerados', () => {
    expect(formatMoveList(['e4', 'e5', 'Nf3'])).toEqual([
      { number: 1, white: 'e4', black: 'e5' },
      { number: 2, white: 'Nf3', black: null },
    ])
  })

  it('devolve lista vazia sem lances', () => {
    expect(formatMoveList([])).toEqual([])
  })
})

describe('formatCaptured', () => {
  it('deduz as capturadas a partir do que sobrou no tabuleiro', () => {
    const placement = [
      { type: 'king' as const, color: 'white' as const },
      { type: 'king' as const, color: 'black' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).toHaveLength(15)
    expect(captured.black).toHaveLength(15)
  })

  it('não acusa captura na posição inicial', () => {
    const placement = [
      ...Array.from({ length: 8 }, () => ({ type: 'pawn' as const, color: 'white' as const })),
      ...Array.from({ length: 8 }, () => ({ type: 'pawn' as const, color: 'black' as const })),
      { type: 'rook' as const, color: 'white' as const },
      { type: 'rook' as const, color: 'white' as const },
      { type: 'knight' as const, color: 'white' as const },
      { type: 'knight' as const, color: 'white' as const },
      { type: 'bishop' as const, color: 'white' as const },
      { type: 'bishop' as const, color: 'white' as const },
      { type: 'queen' as const, color: 'white' as const },
      { type: 'king' as const, color: 'white' as const },
      { type: 'rook' as const, color: 'black' as const },
      { type: 'rook' as const, color: 'black' as const },
      { type: 'knight' as const, color: 'black' as const },
      { type: 'knight' as const, color: 'black' as const },
      { type: 'bishop' as const, color: 'black' as const },
      { type: 'bishop' as const, color: 'black' as const },
      { type: 'queen' as const, color: 'black' as const },
      { type: 'king' as const, color: 'black' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).toEqual([])
    expect(captured.black).toEqual([])
  })

  it('conta uma dama promovida como peão que voltou, não como captura negativa', () => {
    // 8 peões brancos viram 7 peões + 1 dama extra: nenhuma captura ocorreu.
    const placement = [
      ...Array.from({ length: 7 }, () => ({ type: 'pawn' as const, color: 'white' as const })),
      { type: 'queen' as const, color: 'white' as const },
      { type: 'queen' as const, color: 'white' as const },
    ]
    const captured = formatCaptured(placement)
    expect(captured.white).not.toContain('queen')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/format.test.ts`
Esperado: FAIL — módulo `format` não existe.

- [ ] **Step 3: Criar `src/ui/format.ts`**

```ts
import type { Color, PieceType } from '../rules/types'
import type { GameStatus } from '../rules/engine'

const NOME: Record<Color, string> = { white: 'brancas', black: 'pretas' }

/** Quantas peças de cada tipo cada lado começa a partida. */
const INICIAIS: Record<PieceType, number> = {
  pawn: 8,
  rook: 2,
  knight: 2,
  bishop: 2,
  queen: 1,
  king: 1,
}

const ORDEM: PieceType[] = ['queen', 'rook', 'bishop', 'knight', 'pawn']

export function formatTurn(turn: Color, status: GameStatus): string {
  if (status === 'checkmate') {
    const vencedor = turn === 'white' ? 'pretas' : 'brancas'
    return `Xeque-mate — ${vencedor} vencem`
  }
  if (status === 'stalemate') return 'Empate por afogamento'
  if (status === 'draw') return 'Empate'
  if (status === 'check') return `Vez das ${NOME[turn]} — xeque`
  return `Vez das ${NOME[turn]}`
}

export function formatMoveList(
  history: string[],
): Array<{ number: number; white: string; black: string | null }> {
  const linhas: Array<{ number: number; white: string; black: string | null }> = []
  for (let i = 0; i < history.length; i += 2) {
    linhas.push({
      number: i / 2 + 1,
      white: history[i],
      black: history[i + 1] ?? null,
    })
  }
  return linhas
}

/**
 * Deduz as capturas comparando o tabuleiro com a posição inicial.
 * Promoção pode deixar a diferença negativa (mais damas que o início);
 * nesse caso a contagem é zerada, nunca negativa.
 */
export function formatCaptured(
  placement: Array<{ type: PieceType; color: Color }>,
): Record<Color, PieceType[]> {
  const resultado: Record<Color, PieceType[]> = { white: [], black: [] }

  for (const color of ['white', 'black'] as const) {
    const vivas = placement.filter((p) => p.color === color)
    for (const type of ORDEM) {
      const faltam = INICIAIS[type] - vivas.filter((p) => p.type === type).length
      for (let i = 0; i < Math.max(0, faltam); i++) resultado[color].push(type)
    }
  }

  return resultado
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/format.test.ts`
Esperado: PASS, 8 testes.

- [ ] **Step 5: Criar `src/ui/hud.ts`**

```ts
import type { Color, PieceType } from '../rules/types'
import type { GameStatus } from '../rules/engine'
import { formatCaptured, formatMoveList, formatTurn } from './format'

export interface HudState {
  turn: Color
  status: GameStatus
  history: string[]
  placement: Array<{ type: PieceType; color: Color }>
}

const SIMBOLO: Record<Color, Record<PieceType, string>> = {
  white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' },
}

export function createHud(container: HTMLElement): { update(state: HudState): void } {
  container.innerHTML = `
    <div class="hud-status"></div>
    <div class="hud-captured" data-side="black"></div>
    <ol class="hud-moves"></ol>
    <div class="hud-captured" data-side="white"></div>
  `

  const status = container.querySelector<HTMLElement>('.hud-status')
  const moves = container.querySelector<HTMLOListElement>('.hud-moves')
  const capturedWhite = container.querySelector<HTMLElement>('[data-side="white"]')
  const capturedBlack = container.querySelector<HTMLElement>('[data-side="black"]')
  if (!status || !moves || !capturedWhite || !capturedBlack) {
    throw new Error('HUD não pôde montar seus elementos')
  }

  return {
    update(state) {
      status.textContent = formatTurn(state.turn, state.status)

      moves.replaceChildren(
        ...formatMoveList(state.history).map((linha) => {
          const li = document.createElement('li')
          li.textContent = `${linha.white}${linha.black ? ` ${linha.black}` : ''}`
          return li
        }),
      )

      const captured = formatCaptured(state.placement)
      // As peças brancas capturadas são troféu das pretas, e vice-versa.
      capturedWhite.textContent = captured.white.map((t) => SIMBOLO.white[t]).join('')
      capturedBlack.textContent = captured.black.map((t) => SIMBOLO.black[t]).join('')
    },
  }
}
```

- [ ] **Step 6: Dar lugar ao HUD em `index.html`**

Dentro de `<body>`, logo depois do `<canvas id="app"></canvas>`:

```html
    <aside id="hud"></aside>
```

E dentro do `<style>` existente, ao final:

```css
      #hud {
        position: fixed; top: 0; right: 0; width: 15rem; height: 100vh;
        box-sizing: border-box; padding: 1rem;
        display: flex; flex-direction: column; gap: .75rem;
        background: rgba(20, 22, 26, .82);
        color: #e8e2d5;
        font: 14px/1.5 system-ui, sans-serif;
        backdrop-filter: blur(6px);
      }
      .hud-status { font-weight: 600; font-size: 1rem; }
      .hud-moves {
        flex: 1; overflow-y: auto; margin: 0; padding-left: 1.75rem;
        font-variant-numeric: tabular-nums;
      }
      .hud-captured { min-height: 1.6rem; font-size: 1.35rem; line-height: 1.2; }
```

- [ ] **Step 7: Ligar o HUD em `src/main.ts`**

Acrescentar aos imports:

```ts
import { createHud } from './ui/hud'
```

Depois de criar `registry` e `engine`, e antes de `createGame`:

```ts
const hudContainer = document.querySelector<HTMLElement>('#hud')
if (!hudContainer) throw new Error('container #hud não encontrado')
const hud = createHud(hudContainer)

function refreshHud(): void {
  hud.update({
    turn: engine.turn(),
    status: engine.status(),
    history: engine.history(),
    placement: registry.placement(),
  })
}
```

E trocar a criação do jogo por:

```ts
const game = createGame({
  engine,
  board,
  registry,
  onChange: refreshHud,
  onTurn: (color) => rig.faceSide(color),
})

refreshHud()
```

- [ ] **Step 8: Verificar no navegador**

Run: `npm run dev`
Esperado: painel à direita mostrando "Vez das brancas"; a cada lance a lista cresce em pares numerados; capturar mostra o símbolo da peça; dar xeque muda o texto; dar mate anuncia o vencedor.

- [ ] **Step 9: Commit**

```bash
git add src/ui/format.ts src/ui/hud.ts index.html src/main.ts tests/format.test.ts
git commit -m "feat(ui): HUD com vez, estado da partida, lances e capturadas"
```

---

### Task 8: Diálogo de promoção

**Files:**
- Create: `src/ui/promotion.ts`
- Modify: `index.html`, `src/main.ts`
- Test: nenhum novo — o fluxo já está coberto por `tests/game.test.ts`, que injeta o diálogo

**Interfaces:**
- Consumes: `Color`, `PieceType`
- Produces: `createPromotionDialog(container: HTMLElement): (color: Color) => Promise<PieceType>`

Até aqui a promoção vira dama automaticamente. Esta tarefa troca o padrão pela escolha do jogador, encaixando na porta que `createGame` já expõe (`promptPromotion`).

- [ ] **Step 1: Criar `src/ui/promotion.ts`**

```ts
import type { Color, PieceType } from '../rules/types'

const ESCOLHAS: PieceType[] = ['queen', 'rook', 'bishop', 'knight']

const SIMBOLO: Record<Color, Record<string, string>> = {
  white: { queen: '♕', rook: '♖', bishop: '♗', knight: '♘' },
  black: { queen: '♛', rook: '♜', bishop: '♝', knight: '♞' },
}

const NOME: Record<string, string> = {
  queen: 'Dama',
  rook: 'Torre',
  bishop: 'Bispo',
  knight: 'Cavalo',
}

/**
 * Devolve uma função que abre o diálogo e resolve com a peça escolhida.
 * Não há como cancelar: a promoção é obrigatória, e o lance já foi aceito
 * pelo motor no momento em que o jogador clicou no destino.
 */
export function createPromotionDialog(
  container: HTMLElement,
): (color: Color) => Promise<PieceType> {
  return (color) =>
    new Promise<PieceType>((resolve) => {
      container.replaceChildren()
      container.hidden = false

      const titulo = document.createElement('p')
      titulo.className = 'promotion-title'
      titulo.textContent = 'Promover para'
      container.appendChild(titulo)

      const linha = document.createElement('div')
      linha.className = 'promotion-choices'

      for (const type of ESCOLHAS) {
        const botao = document.createElement('button')
        botao.type = 'button'
        botao.title = NOME[type]
        botao.setAttribute('aria-label', NOME[type])
        botao.textContent = SIMBOLO[color][type]
        botao.addEventListener(
          'click',
          () => {
            container.hidden = true
            container.replaceChildren()
            resolve(type)
          },
          { once: true },
        )
        linha.appendChild(botao)
      }

      container.appendChild(linha)
      linha.querySelector('button')?.focus()
    })
}
```

- [ ] **Step 2: Dar lugar ao diálogo em `index.html`**

Depois do `<aside id="hud"></aside>`:

```html
    <div id="promotion" hidden></div>
```

E ao final do `<style>`:

```css
      #promotion {
        position: fixed; inset: 0; margin: auto;
        width: max-content; height: max-content;
        padding: 1rem 1.25rem; border-radius: .75rem;
        background: rgba(20, 22, 26, .95); color: #e8e2d5;
        font: 14px/1.4 system-ui, sans-serif; text-align: center;
        box-shadow: 0 1.5rem 3rem rgba(0, 0, 0, .5);
      }
      #promotion[hidden] { display: none; }
      .promotion-title { margin: 0 0 .6rem; }
      .promotion-choices { display: flex; gap: .4rem; }
      .promotion-choices button {
        width: 3rem; height: 3rem; font-size: 2rem; cursor: pointer;
        border: 1px solid #4a4f57; border-radius: .5rem;
        background: #2b2f36; color: inherit;
      }
      .promotion-choices button:hover,
      .promotion-choices button:focus-visible { background: #3b414a; }
```

- [ ] **Step 3: Ligar o diálogo em `src/main.ts`**

Acrescentar aos imports:

```ts
import { createPromotionDialog } from './ui/promotion'
```

Antes de `createGame`:

```ts
const promotionContainer = document.querySelector<HTMLElement>('#promotion')
if (!promotionContainer) throw new Error('container #promotion não encontrado')
const promptPromotion = createPromotionDialog(promotionContainer)
```

E acrescentar a linha `promptPromotion,` às dependências passadas a `createGame`.

- [ ] **Step 4: Verificar a suíte inteira e o build**

```bash
npm run typecheck && npm test && npm run build
```

Esperado: os três limpos.

- [ ] **Step 5: Verificar o critério de pronto da fase no navegador**

Run: `npm run dev`

Jogar **uma partida inteira até xeque-mate**, exercitando de propósito:
- roque curto e roque longo;
- uma captura en passant;
- uma promoção escolhendo cavalo, não dama — a peça na casa tem que virar cavalo;
- um xeque, com o HUD anunciando;
- o mate travando novos lances.

Nenhum erro no console. Em especial: se aparecer `cena divergiu do motor`, é a trava de reconciliação fazendo o trabalho dela — investigue o lance que a disparou em vez de removê-la.

- [ ] **Step 6: Commit**

```bash
git add src/ui/promotion.ts index.html src/main.ts
git commit -m "feat(ui): diálogo de escolha da peça de promoção"
```

---

## Fora do escopo desta fase

Animação de lance e de batalha, som, desfazer, IA. A Fase 2 acrescenta `src/director/` com as timelines e substitui `applyEvents` pela execução coreografada — o contrato de `GameEvent` foi desenhado para que `rules/` não precise mudar.
