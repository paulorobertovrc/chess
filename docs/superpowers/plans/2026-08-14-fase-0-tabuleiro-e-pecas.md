# Fase 0 — Tabuleiro e peças geradas por código — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma cena 3D no navegador com o tabuleiro de xadrez, as 32 peças geradas por código e câmera orbital — sem regras de jogo ainda. Critério de pronto: as 6 formas são reconhecíveis à primeira vista.

**Architecture:** Três camadas com fronteiras duras (`rules/` e `director/` não importam `three`). Nesta fase só existem `rules/types.ts` (tipos puros) e `scene/`. A geometria das peças é gerada por revolução (`LatheGeometry`) a partir de perfis 2D declarados como dados, mais detalhes fundidos via `mergeGeometries`. O cavalo é a exceção: silhueta lateral extrudada.

**Tech Stack:** TypeScript (strict) · Vite · Three.js · Vitest

**Spec:** `docs/superpowers/specs/2026-08-14-xadrez-3d-batalhas-design.md`

## Global Constraints

- Node ≥ 20. Gerenciador: `npm`.
- TypeScript em `strict: true`. Nenhum `any` implícito, nenhum `@ts-ignore`.
- **`src/rules/` e `src/director/` nunca importam `three`.** Nesta fase isso vale só para `rules/types.ts`, mas a regra já está de pé.
- Unidade de mundo: **1 casa = 1 unidade**. Topo do tabuleiro em `y = 0`. Peças assentam com a base em `y = 0`.
- Coordenadas: coluna `a`→`h` cresce em **+X**; fileira `1`→`8` cresce em **−Z**. Logo `a1 = (−3.5, 0, +3.5)` e `h8 = (+3.5, 0, −3.5)`. As brancas jogam do lado **+Z** (câmera inicial).
- **Raio máximo de qualquer peça: 0.40.** Acima disso peças vizinhas se tocam.
- **`PIECE_HEIGHTS` é a altura FINAL da peça montada**, não a altura do perfil. O perfil de revolução termina em `≤ PIECE_HEIGHTS[tipo]`; os detalhes fundidos (ameias, coroa, cruz, cabeça) completam exatamente até lá.
- Todo ponto passado a `LatheGeometry` deve ter **x > 0** (exigência documentada da API; usar `EPS = 0.001` para fechar topo e base).
- Testes rodam em ambiente Node, sem WebGL. Geometria e materiais do Three.js funcionam sem contexto gráfico; **nunca instanciar `WebGLRenderer` em teste**.
- Commits em Conventional Commits, com a linha `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`.

## Desvio deliberado da spec

A spec previa a **fenda do bispo** como "caixa fina rotacionada" fundida à mitra. Isso está errado: `mergeGeometries` **soma** geometria, não subtrai — sem uma biblioteca de CSG a caixa vira saliência, não corte. Substituição: a fenda vira um **sulco anelar no próprio perfil de revolução** (uma reentrância no raio logo abaixo do topo da mitra). Custa zero geometria extra, é fiel ao vocabulário de revolução e lê como bispo. Nenhuma dependência de CSG entra no projeto.

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` | andaime |
| `src/main.ts` | ponto de entrada do browser |
| `src/app.ts` | renderer, cena raiz, loop de render, resize |
| `src/rules/types.ts` | `Square`, `PieceType`, `Color` — puro, sem three |
| `src/scene/coords.ts` | casa ↔ coordenada de mundo |
| `src/scene/board.ts` | 64 casas, moldura, destaque por casa |
| `src/scene/lighting.ts` | luz direcional com sombra + preenchimento |
| `src/scene/camera.ts` | órbita com limites + giro de turno |
| `src/scene/pieces/profiles.ts` | perfis 2D e alturas — dados puros |
| `src/scene/pieces/lathe.ts` | revolução de um perfil (isolado para não fechar ciclo de imports) |
| `src/scene/pieces/build.ts` | montagem: revolução + detalhes fundidos |
| `src/scene/pieces/knight.ts` | silhueta extrudada do cavalo |
| `src/scene/pieces/factory.ts` | material, pivô na base, posição inicial |

---

### Task 1: Andaime do projeto

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.ts`, `src/app.ts`

**Interfaces:**
- Consumes: nada
- Produces: `createApp(canvas: HTMLCanvasElement): App`, onde
  `App = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; onFrame(cb: (dt: number) => void): void; start(): void }`

Andaime não tem teste unitário próprio. O portão desta tarefa é `npm run typecheck`, `npm run build` e uma verificação visual (tela escura, console sem erro). O primeiro teste real nasce na Task 2.

- [ ] **Step 1: Criar `package.json` e instalar dependências**

```json
{
  "name": "chess-3d",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

Rodar:

```bash
npm install three
npm install -D typescript vite vitest @types/three
```

- [ ] **Step 2: Registrar a versão resolvida do Three.js**

Rodar `npm ls three` e copiar a versão exata da saída para um comentário na primeira linha de `src/app.ts`, por exemplo `// three 0.180.0`. A API de addons já mudou de caminho entre versões; saber qual está travada evita depuração cega depois.

- [ ] **Step 3: Criar `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vitest/globals"]
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

- [ ] **Step 4: Criar `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

- [ ] **Step 5: Criar `.gitignore`**

```
node_modules/
dist/
.DS_Store
*.local
```

- [ ] **Step 6: Criar `index.html`**

```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Xadrez 3D</title>
    <style>
      html, body { margin: 0; height: 100%; background: #1a1d21; overflow: hidden; }
      #app { display: block; width: 100vw; height: 100vh; }
    </style>
  </head>
  <body>
    <canvas id="app"></canvas>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

- [ ] **Step 7: Criar `src/app.ts`**

```ts
import * as THREE from 'three'

export interface App {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  onFrame(cb: (dt: number) => void): void
  start(): void
}

export function createApp(canvas: HTMLCanvasElement): App {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x1a1d21)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  camera.position.set(0, 7, 8)
  camera.lookAt(0, 0, 0)

  const callbacks: Array<(dt: number) => void> = []
  const clock = new THREE.Clock()

  function resize(): void {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
  }

  function frame(): void {
    requestAnimationFrame(frame)
    resize()
    // Limite de dt: uma aba em segundo plano acumula tempo e teleportaria animações.
    const dt = Math.min(clock.getDelta(), 0.1)
    for (const cb of callbacks) cb(dt)
    renderer.render(scene, camera)
  }

  return {
    scene,
    camera,
    renderer,
    onFrame(cb) {
      callbacks.push(cb)
    },
    start() {
      frame()
    },
  }
}
```

- [ ] **Step 8: Criar `src/main.ts`**

```ts
import { createApp } from './app'

const canvas = document.querySelector<HTMLCanvasElement>('#app')
if (!canvas) throw new Error('canvas #app não encontrado')

const app = createApp(canvas)
app.start()
```

- [ ] **Step 9: Verificar**

```bash
npm run typecheck && npm run build
```

Esperado: ambos sem erro. Depois `npm run dev` e abrir a URL — tela cinza-escura uniforme, console sem erro.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: andaime Vite + TypeScript + Three.js + Vitest"
```

---

### Task 2: Coordenadas casa ↔ mundo

**Files:**
- Create: `src/rules/types.ts`, `src/scene/coords.ts`
- Test: `tests/coords.test.ts`

**Interfaces:**
- Consumes: nada
- Produces:
  - `type File = 'a'|'b'|'c'|'d'|'e'|'f'|'g'|'h'`, `type Rank = 1|…|8`, `type Square = string`
  - `type PieceType = 'pawn'|'knight'|'bishop'|'rook'|'queen'|'king'`, `type Color = 'white'|'black'`
  - `FILES: readonly File[]`, `RANKS: readonly Rank[]`
  - `isSquare(v: string): boolean`
  - `squareToWorld(square: Square): { x: number; z: number }`
  - `worldToSquare(x: number, z: number): Square | null`
  - `ALL_SQUARES: readonly Square[]` (64 casas)

- [ ] **Step 1: Escrever o teste que falha**

`tests/coords.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { squareToWorld, worldToSquare, ALL_SQUARES, isSquare } from '../src/scene/coords'

describe('coords', () => {
  it('põe a1 no canto próximo das brancas e h8 no oposto', () => {
    expect(squareToWorld('a1')).toEqual({ x: -3.5, z: 3.5 })
    expect(squareToWorld('h8')).toEqual({ x: 3.5, z: -3.5 })
  })

  it('põe e4 na posição esperada', () => {
    expect(squareToWorld('e4')).toEqual({ x: 0.5, z: 0.5 })
  })

  it('lista exatamente 64 casas distintas', () => {
    expect(ALL_SQUARES).toHaveLength(64)
    expect(new Set(ALL_SQUARES).size).toBe(64)
  })

  it('faz ida e volta em todas as 64 casas', () => {
    for (const sq of ALL_SQUARES) {
      const { x, z } = squareToWorld(sq)
      expect(worldToSquare(x, z)).toBe(sq)
    }
  })

  it('resolve pontos dentro da casa, não só o centro', () => {
    // A casa e4 ocupa x ∈ [0,1] e z ∈ [0,1].
    expect(worldToSquare(0.01, 0.01)).toBe('e4')
    expect(worldToSquare(0.99, 0.99)).toBe('e4')
    // Um passo além, já é a casa vizinha.
    expect(worldToSquare(1.01, 0.5)).toBe('f4')
    expect(worldToSquare(0.5, -0.01)).toBe('e5')
  })

  it('devolve null fora do tabuleiro', () => {
    expect(worldToSquare(4.2, 0)).toBeNull()
    expect(worldToSquare(0, -4.01)).toBeNull()
    expect(worldToSquare(-4.5, 0)).toBeNull()
  })

  it('valida notação de casa', () => {
    expect(isSquare('a1')).toBe(true)
    expect(isSquare('i9')).toBe(false)
    expect(isSquare('e')).toBe(false)
  })

  it('lança em casa inválida', () => {
    expect(() => squareToWorld('z9')).toThrow()
  })
})
```

- [ ] **Step 2: Rodar o teste e ver falhar**

Run: `npx vitest run tests/coords.test.ts`
Esperado: FAIL — "Failed to resolve import '../src/scene/coords'".

- [ ] **Step 3: Criar `src/rules/types.ts`**

```ts
export type File = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type Square = string

export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'
export type Color = 'white' | 'black'

export const FILES: readonly File[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8]
```

- [ ] **Step 4: Criar `src/scene/coords.ts`**

```ts
import { FILES, RANKS, type File, type Square } from '../rules/types'

/** Metade do lado do tabuleiro, em unidades de mundo (1 casa = 1 unidade). */
const HALF = 4

export const ALL_SQUARES: readonly Square[] = RANKS.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}`),
)

const SQUARE_SET = new Set(ALL_SQUARES)

export function isSquare(v: string): boolean {
  return SQUARE_SET.has(v)
}

export function squareToWorld(square: Square): { x: number; z: number } {
  if (!isSquare(square)) throw new Error(`casa inválida: ${square}`)
  const fileIndex = FILES.indexOf(square[0] as File)
  const rankIndex = Number(square[1]) - 1
  return {
    x: fileIndex - HALF + 0.5,
    z: HALF - 0.5 - rankIndex,
  }
}

export function worldToSquare(x: number, z: number): Square | null {
  const fileIndex = Math.floor(x + HALF)
  const rankIndex = Math.floor(HALF - z)
  if (fileIndex < 0 || fileIndex > 7 || rankIndex < 0 || rankIndex > 7) return null
  return `${FILES[fileIndex]}${rankIndex + 1}`
}
```

- [ ] **Step 5: Rodar o teste e ver passar**

Run: `npx vitest run tests/coords.test.ts`
Esperado: PASS, 8 testes.

- [ ] **Step 6: Commit**

```bash
git add src/rules/types.ts src/scene/coords.ts tests/coords.test.ts
git commit -m "feat(scene): conversão entre casa algébrica e coordenada de mundo"
```

---

### Task 3: Tabuleiro

**Files:**
- Create: `src/scene/board.ts`
- Modify: `src/main.ts`
- Test: `tests/board.test.ts`

**Interfaces:**
- Consumes: `squareToWorld`, `ALL_SQUARES`, `isSquare`, `Square`
- Produces:
  - `type HighlightKind = 'selected' | 'move' | 'capture'`
  - `createBoard(): Board`
  - `interface Board { group: THREE.Group; squareMesh(square: Square): THREE.Mesh; setHighlight(square: Square, kind: HighlightKind | null): void; clearHighlights(): void }`

- [ ] **Step 1: Escrever o teste que falha**

`tests/board.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createBoard } from '../src/scene/board'
import { squareToWorld, ALL_SQUARES } from '../src/scene/coords'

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
```

- [ ] **Step 2: Rodar o teste e ver falhar**

Run: `npx vitest run tests/board.test.ts`
Esperado: FAIL — módulo `board` não existe.

- [ ] **Step 3: Criar `src/scene/board.ts`**

```ts
import * as THREE from 'three'
import { ALL_SQUARES, isSquare, squareToWorld } from './coords'
import type { Square } from '../rules/types'

export type HighlightKind = 'selected' | 'move' | 'capture'

const LIGHT_SQUARE = 0xdcc9a8
const DARK_SQUARE = 0x6b4a33
const FRAME_COLOR = 0x3d2a1d
const SQUARE_THICKNESS = 0.2

const HIGHLIGHT: Record<HighlightKind, number> = {
  selected: 0x3b6fd4,
  move: 0x2f9e57,
  capture: 0xb63030,
}

export interface Board {
  group: THREE.Group
  squareMesh(square: Square): THREE.Mesh
  setHighlight(square: Square, kind: HighlightKind | null): void
  clearHighlights(): void
}

function isLightSquare(square: Square): boolean {
  const fileIndex = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rankIndex = Number(square[1]) - 1
  // a1 (0,0) é escura: soma ímpar → clara.
  return (fileIndex + rankIndex) % 2 === 1
}

export function createBoard(): Board {
  const group = new THREE.Group()
  group.name = 'board'

  const meshes = new Map<Square, THREE.Mesh>()
  const highlighted = new Set<Square>()

  // Geometria compartilhada; material individual por casa — é o que permite
  // acender uma casa sozinha sem clonar material sob demanda.
  const squareGeometry = new THREE.BoxGeometry(1, SQUARE_THICKNESS, 1)

  for (const square of ALL_SQUARES) {
    const material = new THREE.MeshStandardMaterial({
      color: isLightSquare(square) ? LIGHT_SQUARE : DARK_SQUARE,
      roughness: 0.75,
      metalness: 0.0,
    })
    const mesh = new THREE.Mesh(squareGeometry, material)
    const { x, z } = squareToWorld(square)
    mesh.position.set(x, -SQUARE_THICKNESS / 2, z)
    mesh.receiveShadow = true
    mesh.name = `square:${square}`
    mesh.userData.square = square
    group.add(mesh)
    meshes.set(square, mesh)
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(9, SQUARE_THICKNESS, 9),
    new THREE.MeshStandardMaterial({ color: FRAME_COLOR, roughness: 0.8 }),
  )
  frame.position.set(0, -SQUARE_THICKNESS / 2 - 0.02, 0)
  frame.receiveShadow = true
  frame.name = 'frame'
  group.add(frame)

  function squareMesh(square: Square): THREE.Mesh {
    const mesh = meshes.get(square)
    if (!mesh) throw new Error(`casa inválida: ${square}`)
    return mesh
  }

  function setHighlight(square: Square, kind: HighlightKind | null): void {
    if (!isSquare(square)) throw new Error(`casa inválida: ${square}`)
    const material = squareMesh(square).material as THREE.MeshStandardMaterial
    if (kind === null) {
      material.emissive.setHex(0x000000)
      material.emissiveIntensity = 1
      highlighted.delete(square)
      return
    }
    material.emissive.setHex(HIGHLIGHT[kind])
    material.emissiveIntensity = 0.55
    highlighted.add(square)
  }

  function clearHighlights(): void {
    for (const square of [...highlighted]) setHighlight(square, null)
  }

  return { group, squareMesh, setHighlight, clearHighlights }
}
```

- [ ] **Step 4: Rodar o teste e ver passar**

Run: `npx vitest run tests/board.test.ts`
Esperado: PASS, 8 testes.

- [ ] **Step 5: Ligar o tabuleiro na cena**

Substituir o conteúdo de `src/main.ts`:

```ts
import * as THREE from 'three'
import { createApp } from './app'
import { createBoard } from './scene/board'

const canvas = document.querySelector<HTMLCanvasElement>('#app')
if (!canvas) throw new Error('canvas #app não encontrado')

const app = createApp(canvas)

const board = createBoard()
app.scene.add(board.group)

// Luz provisória — substituída na Task 4.
app.scene.add(new THREE.AmbientLight(0xffffff, 1.2))

app.start()
```

- [ ] **Step 6: Verificar visualmente**

Run: `npm run dev`
Esperado: tabuleiro 8×8 com casas alternadas, moldura marrom em volta, casa a1 escura no canto próximo à câmera à esquerda.

- [ ] **Step 7: Commit**

```bash
git add src/scene/board.ts src/main.ts tests/board.test.ts
git commit -m "feat(scene): tabuleiro 8x8 com destaque por casa"
```

---

### Task 4: Luz e câmera orbital com giro de turno

**Files:**
- Create: `src/scene/lighting.ts`, `src/scene/camera.ts`
- Modify: `src/main.ts`
- Test: `tests/camera.test.ts`

**Interfaces:**
- Consumes: `App`, `Color`
- Produces:
  - `createLighting(): THREE.Group`
  - `SIDE_AZIMUTH: Record<Color, number>`
  - `shortestAngleTo(from: number, to: number): number`
  - `createCameraRig(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement): CameraRig`
  - `interface CameraRig { controls: OrbitControls; faceSide(color: Color): void; update(dt: number): void }`

- [ ] **Step 1: Escrever o teste que falha**

Só a matemática do giro é testável sem WebGL — e é exatamente onde se erra.

`tests/camera.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { shortestAngleTo, SIDE_AZIMUTH } from '../src/scene/camera'

describe('shortestAngleTo', () => {
  it('devolve o próprio alvo quando já é o caminho curto', () => {
    expect(shortestAngleTo(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2)
  })

  it('escolhe o sentido curto em vez de dar a volta', () => {
    // De 6.0 rad até 0: o alvo equivalente curto é 2π, não 0.
    expect(shortestAngleTo(6.0, 0)).toBeCloseTo(2 * Math.PI)
    // De 3.0 rad até 0: recuar (−3.0) é mais curto que avançar (+3.28).
    expect(shortestAngleTo(3.0, 0)).toBeCloseTo(0)
  })

  it('nunca produz um deslocamento maior que meia volta', () => {
    for (const from of [-7, -3.2, -0.1, 0, 1.5, 3.2, 6.9, 12]) {
      for (const to of [0, Math.PI, -Math.PI / 3]) {
        expect(Math.abs(shortestAngleTo(from, to) - from)).toBeLessThanOrEqual(Math.PI + 1e-9)
      }
    }
  })

  it('mantém equivalência angular com o alvo', () => {
    const result = shortestAngleTo(6.0, 0)
    expect(Math.abs(Math.sin(result))).toBeCloseTo(0)
    expect(Math.cos(result)).toBeCloseTo(1)
  })
})

describe('SIDE_AZIMUTH', () => {
  it('põe brancas e pretas em lados opostos', () => {
    expect(Math.abs(SIDE_AZIMUTH.white - SIDE_AZIMUTH.black)).toBeCloseTo(Math.PI)
  })
})
```

- [ ] **Step 2: Rodar o teste e ver falhar**

Run: `npx vitest run tests/camera.test.ts`
Esperado: FAIL — módulo `camera` não existe.

- [ ] **Step 3: Criar `src/scene/camera.ts`**

```ts
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Color } from '../rules/types'

/** Azimute de órbita de cada lado. 0 = câmera em +Z, olhando para −Z. */
export const SIDE_AZIMUTH: Record<Color, number> = {
  white: 0,
  black: Math.PI,
}

/** Duração do giro de turno, em segundos. */
const FLIP_DURATION = 0.9

/**
 * Ângulo equivalente a `to` (mod 2π) mais próximo de `from`.
 * Sem isso, virar de 350° para 10° faz a câmera dar quase uma volta inteira.
 */
export function shortestAngleTo(from: number, to: number): number {
  const delta =
    (((to - from + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
  return from + delta
}

export interface CameraRig {
  controls: OrbitControls
  faceSide(color: Color): void
  update(dt: number): void
}

export function createCameraRig(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
): CameraRig {
  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 0, 0)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 6
  controls.maxDistance = 20
  // Nunca deixar a câmera passar por baixo do tabuleiro.
  controls.minPolarAngle = 0.15
  controls.maxPolarAngle = Math.PI / 2 - 0.08
  controls.update()

  let flipFrom = 0
  let flipTo = 0
  let flipElapsed = FLIP_DURATION

  function faceSide(color: Color): void {
    flipFrom = controls.getAzimuthalAngle()
    flipTo = shortestAngleTo(flipFrom, SIDE_AZIMUTH[color])
    flipElapsed = 0
  }

  function update(dt: number): void {
    if (flipElapsed < FLIP_DURATION) {
      flipElapsed = Math.min(flipElapsed + dt, FLIP_DURATION)
      const t = flipElapsed / FLIP_DURATION
      // easeInOutCubic
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      const azimuth = flipFrom + (flipTo - flipFrom) * eased
      const polar = controls.getPolarAngle()
      const radius = camera.position.distanceTo(controls.target)
      camera.position.set(
        controls.target.x + radius * Math.sin(polar) * Math.sin(azimuth),
        controls.target.y + radius * Math.cos(polar),
        controls.target.z + radius * Math.sin(polar) * Math.cos(azimuth),
      )
    }
    controls.update()
  }

  return { controls, faceSide, update }
}
```

Se o import de `three/addons/controls/OrbitControls.js` não resolver os tipos, trocar por `three/examples/jsm/controls/OrbitControls.js` — é o mesmo arquivo; `addons` é só um alias no `package.json` do Three.js. Não silenciar com `@ts-ignore`.

- [ ] **Step 4: Rodar o teste e ver passar**

Run: `npx vitest run tests/camera.test.ts`
Esperado: PASS, 5 testes.

- [ ] **Step 5: Criar `src/scene/lighting.ts`**

```ts
import * as THREE from 'three'

export function createLighting(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'lighting'

  const key = new THREE.DirectionalLight(0xfff4e0, 2.4)
  key.position.set(5, 9, 6)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  // O frustum precisa cobrir o tabuleiro (9x9) e nada além: apertado corta
  // a sombra, largo desperdiça resolução.
  key.shadow.camera.left = -7
  key.shadow.camera.right = 7
  key.shadow.camera.top = 7
  key.shadow.camera.bottom = -7
  key.shadow.camera.near = 1
  key.shadow.camera.far = 25
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.02
  group.add(key)
  group.add(key.target)

  const fill = new THREE.HemisphereLight(0xbfd4ff, 0x2a2118, 0.7)
  group.add(fill)

  return group
}
```

- [ ] **Step 6: Ligar luz e câmera em `src/main.ts`**

```ts
import { createApp } from './app'
import { createBoard } from './scene/board'
import { createLighting } from './scene/lighting'
import { createCameraRig } from './scene/camera'

const canvas = document.querySelector<HTMLCanvasElement>('#app')
if (!canvas) throw new Error('canvas #app não encontrado')

const app = createApp(canvas)
app.scene.add(createLighting())

const board = createBoard()
app.scene.add(board.group)

const rig = createCameraRig(app.camera, canvas)
app.onFrame((dt) => rig.update(dt))

// Verificação manual do giro até a Fase 1 ligar isso ao turno do jogo.
window.addEventListener('keydown', (e) => {
  if (e.key === 'w') rig.faceSide('white')
  if (e.key === 'b') rig.faceSide('black')
})

app.start()
```

- [ ] **Step 7: Verificar visualmente**

Run: `npm run dev`
Esperado: tabuleiro iluminado com relevo e sombra suave; arrastar orbita sem passar por baixo; roda dá zoom entre 6 e 20; `w` e `b` giram 180° suavemente, sempre pelo caminho curto.

- [ ] **Step 8: Commit**

```bash
git add src/scene/lighting.ts src/scene/camera.ts src/main.ts tests/camera.test.ts
git commit -m "feat(scene): iluminação com sombra e câmera orbital com giro de turno"
```

---

### Task 5: Perfis de revolução e o peão

**Files:**
- Create: `src/scene/pieces/profiles.ts`, `src/scene/pieces/lathe.ts`, `src/scene/pieces/build.ts`
- Modify: `src/main.ts`
- Test: `tests/profiles.test.ts`, `tests/build.test.ts`

**Interfaces:**
- Consumes: `PieceType`
- Produces:
  - `type ProfilePoint = readonly [radius: number, height: number]`
  - `MAX_PIECE_RADIUS = 0.4`
  - `PIECE_HEIGHTS: Record<PieceType, number>` — altura **final** da peça montada
  - `PROFILES: Record<PieceType, readonly ProfilePoint[]>`
  - `profileTop(type: PieceType): number` — altura do último ponto do perfil
  - `latheFromProfile(profile: readonly ProfilePoint[], segments?: number): THREE.BufferGeometry`
  - `buildPieceGeometry(type: PieceType): THREE.BufferGeometry`

`lathe.ts` existe separado de `build.ts` de propósito: na Task 7, `knight.ts` precisa de `latheFromProfile` e `build.ts` precisa de `knight.ts` — juntos fechariam um ciclo de imports.

- [ ] **Step 1: Escrever o teste de invariantes dos perfis**

`tests/profiles.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { PROFILES, PIECE_HEIGHTS, MAX_PIECE_RADIUS, profileTop } from '../src/scene/pieces/profiles'
import type { PieceType } from '../src/rules/types'

const TYPES: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']

describe('perfis de revolução', () => {
  it('define um perfil para cada tipo de peça', () => {
    for (const type of TYPES) {
      expect(PROFILES[type].length, type).toBeGreaterThan(3)
    }
  })

  it('mantém todo raio estritamente positivo (exigência do LatheGeometry)', () => {
    for (const type of TYPES) {
      for (const [radius] of PROFILES[type]) {
        expect(radius, type).toBeGreaterThan(0)
      }
    }
  })

  it('não deixa nenhuma peça encostar na casa vizinha', () => {
    for (const type of TYPES) {
      for (const [radius] of PROFILES[type]) {
        expect(radius, type).toBeLessThanOrEqual(MAX_PIECE_RADIUS)
      }
    }
  })

  it('sobe monotonicamente em altura', () => {
    for (const type of TYPES) {
      const heights = PROFILES[type].map(([, h]) => h)
      for (let i = 1; i < heights.length; i++) {
        expect(heights[i], `${type}[${i}]`).toBeGreaterThanOrEqual(heights[i - 1])
      }
    }
  })

  it('começa em y=0 e nunca ultrapassa a altura final da peça', () => {
    for (const type of TYPES) {
      expect(PROFILES[type][0][1], type).toBe(0)
      expect(profileTop(type), type).toBeLessThanOrEqual(PIECE_HEIGHTS[type] + 1e-9)
    }
  })

  it('mantém a hierarquia clássica de alturas', () => {
    const { king, queen, bishop, knight, rook, pawn } = PIECE_HEIGHTS
    expect(king).toBeGreaterThan(queen)
    expect(queen).toBeGreaterThan(bishop)
    expect(bishop).toBeGreaterThan(knight)
    expect(knight).toBeGreaterThan(rook)
    expect(rook).toBeGreaterThan(pawn)
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/profiles.test.ts`
Esperado: FAIL — módulo `profiles` não existe.

- [ ] **Step 3: Criar `src/scene/pieces/profiles.ts`**

Números iniciais para afinar visualmente depois; a estrutura é o que importa. Note que os perfis de torre, rainha, rei e cavalo param **abaixo** da altura final — os detalhes das Tasks 6 e 7 completam exatamente até `PIECE_HEIGHTS`.

```ts
import type { PieceType } from '../../rules/types'

/** `[raio, altura]` em unidades de mundo. 1 casa = 1 unidade. */
export type ProfilePoint = readonly [radius: number, height: number]

/** Raio máximo antes de peças vizinhas se tocarem. */
export const MAX_PIECE_RADIUS = 0.4

/** O LatheGeometry exige x > 0; este é o "quase zero" que fecha topo e base. */
const EPS = 0.001

/** Altura FINAL de cada peça montada, detalhes incluídos. */
export const PIECE_HEIGHTS: Record<PieceType, number> = {
  king: 1.0,
  queen: 0.9,
  bishop: 0.78,
  knight: 0.72,
  rook: 0.62,
  pawn: 0.55,
}

const pawn: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.2, 0.0],
  [0.2, 0.035],
  [0.165, 0.06],
  [0.125, 0.1],
  [0.09, 0.15],
  [0.075, 0.23],
  [0.07, 0.29],
  [0.105, 0.325],
  [0.105, 0.35],
  [0.062, 0.375],
  [0.105, 0.415],
  [0.115, 0.46],
  [0.095, 0.515],
  [EPS, 0.55],
]

/** Termina em 0.53: as 6 ameias (0.09 de altura) completam até 0.62. */
const rook: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.23, 0.0],
  [0.23, 0.04],
  [0.19, 0.075],
  [0.155, 0.13],
  [0.15, 0.33],
  [0.165, 0.38],
  [0.165, 0.4],
  [0.21, 0.44],
  [0.21, 0.5],
  [0.19, 0.53],
  [EPS, 0.53],
]

/** Inteiro na revolução — o sulco anelar substitui a fenda da mitra. */
const bishop: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.22, 0.0],
  [0.22, 0.04],
  [0.18, 0.07],
  [0.13, 0.12],
  [0.085, 0.2],
  [0.075, 0.32],
  [0.115, 0.37],
  [0.115, 0.4],
  [0.07, 0.43],
  [0.115, 0.5],
  [0.13, 0.58],
  [0.105, 0.615],
  [0.085, 0.63],
  [0.105, 0.645],
  [0.1, 0.7],
  [0.055, 0.735],
  [0.045, 0.755],
  [EPS, 0.78],
]

/** Termina em 0.82: a coroa de 8 pontas completa até 0.9. */
const queen: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.25, 0.0],
  [0.25, 0.045],
  [0.2, 0.08],
  [0.145, 0.14],
  [0.09, 0.26],
  [0.08, 0.42],
  [0.125, 0.47],
  [0.125, 0.5],
  [0.075, 0.535],
  [0.115, 0.6],
  [0.15, 0.68],
  [0.165, 0.74],
  [0.15, 0.78],
  [0.13, 0.8],
  [0.09, 0.82],
  [EPS, 0.82],
]

/** Termina em 0.87: a cruz completa até 1.0. */
const king: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.26, 0.0],
  [0.26, 0.045],
  [0.21, 0.08],
  [0.15, 0.15],
  [0.095, 0.3],
  [0.085, 0.47],
  [0.13, 0.52],
  [0.13, 0.55],
  [0.08, 0.585],
  [0.12, 0.65],
  [0.155, 0.73],
  [0.16, 0.79],
  [0.135, 0.83],
  [0.075, 0.86],
  [0.075, 0.87],
  [EPS, 0.87],
]

/** Só o pedestal: a cabeça extrudada (`knight.ts`) completa até 0.72. */
const knight: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.23, 0.0],
  [0.23, 0.04],
  [0.19, 0.075],
  [0.155, 0.13],
  [0.14, 0.24],
  [0.15, 0.28],
  [0.15, 0.3],
  [EPS, 0.3],
]

export const PROFILES: Record<PieceType, readonly ProfilePoint[]> = {
  pawn,
  rook,
  bishop,
  knight,
  queen,
  king,
}

/** Altura em que o corpo de revolução termina — onde os detalhes se encaixam. */
export function profileTop(type: PieceType): number {
  const profile = PROFILES[type]
  return profile[profile.length - 1][1]
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/profiles.test.ts`
Esperado: PASS, 6 testes.

- [ ] **Step 5: Escrever o teste do construtor de geometria**

`tests/build.test.ts`:

```ts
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
```

- [ ] **Step 6: Rodar e ver falhar**

Run: `npx vitest run tests/build.test.ts`
Esperado: FAIL — módulos `lathe` e `build` não existem.

- [ ] **Step 7: Criar `src/scene/pieces/lathe.ts`**

```ts
import * as THREE from 'three'
import type { ProfilePoint } from './profiles'

const LATHE_SEGMENTS = 48

export function latheFromProfile(
  profile: readonly ProfilePoint[],
  segments = LATHE_SEGMENTS,
): THREE.BufferGeometry {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height))
  return new THREE.LatheGeometry(points, segments)
}
```

- [ ] **Step 8: Criar `src/scene/pieces/build.ts`**

Nesta tarefa só existe revolução pura; as Tasks 6 e 7 acrescentam os detalhes.

```ts
import * as THREE from 'three'
import { latheFromProfile } from './lathe'
import { PROFILES } from './profiles'
import type { PieceType } from '../../rules/types'

export function buildPieceGeometry(type: PieceType): THREE.BufferGeometry {
  return latheFromProfile(PROFILES[type])
}
```

- [ ] **Step 9: Rodar e ver passar**

Run: `npx vitest run tests/build.test.ts`
Esperado: PASS, 5 testes.

- [ ] **Step 10: Ver o peão na tela e afinar o perfil**

Em `src/main.ts`, acrescentar aos imports do topo:

```ts
import * as THREE from 'three'
import { buildPieceGeometry } from './scene/pieces/build'
import { squareToWorld } from './scene/coords'
```

e, logo antes de `app.start()`, um bloco de sonda temporário:

```ts
const probeMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.35 })
const probe = new THREE.Mesh(buildPieceGeometry('pawn'), probeMaterial)
const probeAt = squareToWorld('e4')
probe.position.set(probeAt.x, 0, probeAt.z)
probe.castShadow = true
app.scene.add(probe)
```

Rodar `npm run dev` e ajustar os números de `pawn` em `profiles.ts` até a silhueta ler como peão — o hot reload aplica na hora, e os testes seguram os invariantes enquanto você mexe.

- [ ] **Step 11: Commit**

```bash
git add src/scene/pieces src/main.ts tests/profiles.test.ts tests/build.test.ts
git commit -m "feat(pieces): perfis de revolução e geometria do peão"
```

---

### Task 6: Detalhes fundidos — torre, bispo, rainha, rei

**Files:**
- Modify: `src/scene/pieces/build.ts`, `src/main.ts`
- Test: `tests/build.test.ts`

**Interfaces:**
- Consumes: `latheFromProfile`, `PROFILES`, `PIECE_HEIGHTS`, `profileTop`
- Produces: `buildPieceGeometry(type)` devolve a peça completa para `rook`, `bishop`, `queen` e `king` (o bispo já sai pronto da revolução — o sulco está no perfil)

- [ ] **Step 1: Acrescentar os testes que falham**

Adicionar dentro do `describe('buildPieceGeometry')` em `tests/build.test.ts`:

```ts
  it('leva torre, rainha e rei à altura final com os detalhes', () => {
    for (const type of ['rook', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      expect(box.max.y, type).toBeCloseTo(PIECE_HEIGHTS[type], 2)
    }
  })

  it('acrescenta altura ao corpo de revolução da torre e da rainha', () => {
    for (const type of ['rook', 'queen'] as const) {
      const lathe = bounds(latheFromProfile(PROFILES[type]))
      const full = bounds(buildPieceGeometry(type))
      expect(full.max.y, type).toBeGreaterThan(lathe.max.y)
    }
  })

  it('deixa o bispo inteiro na revolução — o sulco está no perfil', () => {
    const lathe = bounds(latheFromProfile(PROFILES.bishop))
    const full = bounds(buildPieceGeometry('bishop'))
    expect(full.max.y).toBeCloseTo(lathe.max.y, 6)
  })

  it('mantém todas as peças de revolução dentro do raio máximo', () => {
    for (const type of ['pawn', 'rook', 'bishop', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      const radius = Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)
      expect(radius, type).toBeLessThanOrEqual(0.4 + 1e-6)
    }
  })

  it('assenta toda peça com a base em y=0', () => {
    for (const type of ['pawn', 'rook', 'bishop', 'queen', 'king'] as const) {
      const box = bounds(buildPieceGeometry(type))
      expect(box.min.y, type).toBeCloseTo(0, 3)
    }
  })
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/build.test.ts`
Esperado: FAIL nos testes de torre, rainha e rei — a revolução pura para abaixo da altura final.

- [ ] **Step 3: Reescrever `src/scene/pieces/build.ts`**

```ts
import * as THREE from 'three'
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'
import { latheFromProfile } from './lathe'
import { PROFILES, PIECE_HEIGHTS, profileTop } from './profiles'
import type { PieceType } from '../../rules/types'

/** Gira e posiciona uma geometria antes do merge. Muta e devolve a mesma instância. */
function placed(
  geometry: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotationY = 0,
): THREE.BufferGeometry {
  if (rotationY !== 0) geometry.rotateY(rotationY)
  geometry.translate(x, y, z)
  return geometry
}

/** Distribui `count` cópias em círculo de raio `radius`, cada uma virada para fora. */
function ring(
  count: number,
  radius: number,
  y: number,
  make: () => THREE.BufferGeometry,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    parts.push(placed(make(), Math.sin(angle) * radius, y, Math.cos(angle) * radius, angle))
  }
  return parts
}

/** Ameias apoiadas no aro da torre, chegando exatamente à altura final. */
function rookCrenellations(): THREE.BufferGeometry[] {
  const height = PIECE_HEIGHTS.rook - profileTop('rook') // 0.09
  const centerY = PIECE_HEIGHTS.rook - height / 2
  return ring(6, 0.16, centerY, () => new THREE.BoxGeometry(0.085, height, 0.06))
}

/** Coroa de 8 pontas mais o orbe central. */
function queenCrown(): THREE.BufferGeometry[] {
  const spikeHeight = 0.09
  const centerY = PIECE_HEIGHTS.queen - spikeHeight / 2
  const spikes = ring(8, 0.115, centerY, () => new THREE.ConeGeometry(0.032, spikeHeight, 10))
  const orb = new THREE.SphereGeometry(0.05, 16, 12)
  orb.translate(0, profileTop('queen') - 0.01, 0)
  return [...spikes, orb]
}

function kingCross(): THREE.BufferGeometry[] {
  const top = profileTop('king')
  const crossHeight = PIECE_HEIGHTS.king - top // 0.13
  const vertical = new THREE.BoxGeometry(0.038, crossHeight, 0.038)
  vertical.translate(0, top + crossHeight / 2, 0)
  const horizontal = new THREE.BoxGeometry(0.105, 0.034, 0.038)
  horizontal.translate(0, top + crossHeight * 0.62, 0)
  return [vertical, horizontal]
}

const DETAILS: Partial<Record<PieceType, () => THREE.BufferGeometry[]>> = {
  rook: rookCrenellations,
  queen: queenCrown,
  king: kingCross,
}

export function buildPieceGeometry(type: PieceType): THREE.BufferGeometry {
  const body = latheFromProfile(PROFILES[type])
  const details = DETAILS[type]?.() ?? []
  if (details.length === 0) return body

  const merged = BufferGeometryUtils.mergeGeometries([body, ...details], false)
  if (!merged) {
    throw new Error(`falha ao fundir a geometria de ${type} — atributos incompatíveis`)
  }
  return merged
}
```

O `throw` é deliberado: `mergeGeometries` devolve `null` em silêncio quando os atributos divergem, e uma peça sumindo da cena sem erro é o tipo de falha que custa uma tarde.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/build.test.ts`
Esperado: PASS, todos os 10 testes.

- [ ] **Step 5: Verificar visualmente cada peça**

Em `src/main.ts`, trocar o bloco de sonda do peão por uma fileira com as cinco peças:

```ts
const probeMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.35 })
const probeTypes = ['pawn', 'rook', 'bishop', 'queen', 'king'] as const
const probeFiles = ['b', 'c', 'd', 'e', 'f']
probeTypes.forEach((type, i) => {
  const mesh = new THREE.Mesh(buildPieceGeometry(type), probeMaterial)
  const at = squareToWorld(`${probeFiles[i]}4`)
  mesh.position.set(at.x, 0, at.z)
  mesh.castShadow = true
  app.scene.add(mesh)
})
```

Rodar `npm run dev`. Critério: cada peça é identificável sem legenda. Afinar `profiles.ts` e as funções de detalhe até chegar lá — se mudar `profileTop` de alguma peça, os detalhes se reajustam sozinhos, porque derivam dele.

- [ ] **Step 6: Commit**

```bash
git add src/scene/pieces/build.ts src/main.ts tests/build.test.ts
git commit -m "feat(pieces): ameias, coroa e cruz fundidas às peças de revolução"
```

---

### Task 7: O cavalo

**Files:**
- Create: `src/scene/pieces/knight.ts`
- Modify: `src/scene/pieces/build.ts`, `src/main.ts`
- Test: `tests/knight.test.ts`

**Interfaces:**
- Consumes: `latheFromProfile`, `PROFILES.knight`, `profileTop`, `PIECE_HEIGHTS`
- Produces: `buildKnightGeometry(): THREE.BufferGeometry` — pedestal + cabeça, base em `y=0`, focinho para **−Z**; `buildPieceGeometry('knight')` passa a delegar para ela

Esta é a peça de maior risco da fase: a única que não sai de revolução. Atacá-la agora, não por último.

- [ ] **Step 1: Escrever o teste que falha**

`tests/knight.test.ts`:

```ts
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

  it('fica entre a torre e o bispo em altura', () => {
    // O bisel da extrusão acrescenta alguns milésimos; a faixa é a restrição real.
    const box = bounds(buildKnightGeometry())
    expect(box.max.y).toBeGreaterThan(PIECE_HEIGHTS.rook)
    expect(box.max.y).toBeLessThan(PIECE_HEIGHTS.bishop)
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/knight.test.ts`
Esperado: FAIL — módulo `knight` não existe.

- [ ] **Step 3: Criar `src/scene/pieces/knight.ts`**

A silhueta é desenhada no plano XY com o focinho em **+X**, extrudada em Z (a espessura da cabeça) e depois girada 90° em Y — o que leva o focinho para **−Z** e deixa a silhueta visível de lado, como numa peça de verdade.

```ts
import * as THREE from 'three'
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'
import { latheFromProfile } from './lathe'
import { PROFILES, profileTop } from './profiles'

/** Espessura da cabeça: o cavalo é achatado, como numa peça real. */
const HEAD_THICKNESS = 0.15

/** Encaixe da cabeça no pedestal — sobreposição que solda as duas partes. */
const HEAD_OVERLAP = 0.02

/**
 * Silhueta lateral da cabeça, no plano XY.
 * Origem no encaixe com o pedestal; focinho em +X; topo das orelhas em +Y (0.44).
 */
function knightSilhouette(): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-0.13, 0.0) // base traseira
  shape.lineTo(0.11, 0.0) // base dianteira
  shape.quadraticCurveTo(0.14, 0.06, 0.15, 0.13) // peito
  shape.quadraticCurveTo(0.2, 0.2, 0.23, 0.27) // pescoço avançando
  shape.quadraticCurveTo(0.25, 0.31, 0.21, 0.33) // focinho
  shape.quadraticCurveTo(0.15, 0.35, 0.1, 0.34) // queixo
  shape.quadraticCurveTo(0.04, 0.36, 0.02, 0.41) // testa
  shape.lineTo(-0.01, 0.38) // entre as orelhas
  shape.lineTo(-0.04, 0.44) // orelha
  shape.lineTo(-0.07, 0.36) // atrás da orelha
  shape.quadraticCurveTo(-0.13, 0.3, -0.15, 0.2) // crina
  shape.quadraticCurveTo(-0.16, 0.1, -0.13, 0.0) // nuca até a base
  shape.closePath()
  return shape
}

function knightHeadGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(knightSilhouette(), {
    depth: HEAD_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 12,
    steps: 1,
  })
  // A extrusão vai de z=0 a z=depth: centralizar na espessura.
  geometry.translate(0, 0, -HEAD_THICKNESS / 2)
  // Focinho de +X para −Z; a silhueta passa a ser vista de lado.
  geometry.rotateY(Math.PI / 2)
  // Empilhar sobre o pedestal, com sobreposição para não deixar fresta.
  geometry.translate(0, profileTop('knight') - HEAD_OVERLAP, 0)
  return geometry
}

export function buildKnightGeometry(): THREE.BufferGeometry {
  const base = latheFromProfile(PROFILES.knight)
  const head = knightHeadGeometry()

  // ExtrudeGeometry e LatheGeometry podem divergir em atributos; normalizar
  // antes do merge evita o `null` silencioso do mergeGeometries.
  const parts = [base, head].map((g) => {
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    }
    return g.index ? g.toNonIndexed() : g
  })

  const merged = BufferGeometryUtils.mergeGeometries(parts, false)
  if (!merged) {
    throw new Error('falha ao fundir a geometria do cavalo — atributos incompatíveis')
  }
  return merged
}
```

- [ ] **Step 4: Delegar em `build.ts`**

Acrescentar o import no topo de `src/scene/pieces/build.ts`:

```ts
import { buildKnightGeometry } from './knight'
```

E abrir `buildPieceGeometry` com o caso especial:

```ts
export function buildPieceGeometry(type: PieceType): THREE.BufferGeometry {
  if (type === 'knight') return buildKnightGeometry()

  const body = latheFromProfile(PROFILES[type])
  // ... resto inalterado
}
```

Não há ciclo de imports: `knight.ts` importa de `lathe.ts` e `profiles.ts`, nunca de `build.ts`.

- [ ] **Step 5: Rodar a suíte inteira**

Run: `npx vitest run`
Esperado: PASS em tudo, incluindo o teste de raio máximo do cavalo.

Se a altura cair fora da faixa entre torre e bispo, ajustar a translação de `knightHeadGeometry` ou a escala da silhueta — **não** afrouxar o teste.

- [ ] **Step 6: Verificar visualmente**

Em `src/main.ts`, acrescentar `'knight'` a `probeTypes` e `'g'` a `probeFiles`. Rodar `npm run dev`.

Critério: lê como cavalo de perfil, olhando para longe da câmera das brancas. Os pontos de `knightSilhouette()` vão pedir várias iterações — é o esperado para esta peça.

- [ ] **Step 7: Commit**

```bash
git add src/scene/pieces/knight.ts src/scene/pieces/build.ts src/main.ts tests/knight.test.ts
git commit -m "feat(pieces): cavalo por extrusão da silhueta lateral"
```

---

### Task 8: Fábrica de peças e posição inicial

**Files:**
- Create: `src/scene/pieces/factory.ts`
- Modify: `src/main.ts`
- Test: `tests/factory.test.ts`

**Interfaces:**
- Consumes: `buildPieceGeometry`, `squareToWorld`, `FILES`, `PieceType`, `Color`, `Square`
- Produces:
  - `INITIAL_POSITION: ReadonlyArray<{ square: Square; type: PieceType; color: Color }>`
  - `interface PieceObject { root: THREE.Object3D; type: PieceType; color: Color; square: Square }`
  - `createPieceFactory(): PieceFactory`
  - `interface PieceFactory { create(type: PieceType, color: Color, square: Square): PieceObject; createInitialPosition(): { group: THREE.Group; pieces: PieceObject[] } }`

O `root` é o **pivô na base** exigido pela spec: origem em `y=0`, no centro da casa, com a malha dentro. Toda a animação da Fase 2 gira e inclina o `root`.

- [ ] **Step 1: Escrever o teste que falha**

`tests/factory.test.ts`:

```ts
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/factory.test.ts`
Esperado: FAIL — módulo `factory` não existe.

- [ ] **Step 3: Criar `src/scene/pieces/factory.ts`**

```ts
import * as THREE from 'three'
import { buildPieceGeometry } from './build'
import { squareToWorld } from '../coords'
import { FILES, type Color, type PieceType, type Square } from '../../rules/types'

const WHITE_COLOR = 0xe9e2d3
const BLACK_COLOR = 0x2f2b33

const BACK_RANK: readonly PieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
]

export const INITIAL_POSITION: ReadonlyArray<{
  square: Square
  type: PieceType
  color: Color
}> = FILES.flatMap((file, i) => [
  { square: `${file}1`, type: BACK_RANK[i], color: 'white' as const },
  { square: `${file}2`, type: 'pawn' as const, color: 'white' as const },
  { square: `${file}7`, type: 'pawn' as const, color: 'black' as const },
  { square: `${file}8`, type: BACK_RANK[i], color: 'black' as const },
])

export interface PieceObject {
  root: THREE.Object3D
  type: PieceType
  color: Color
  square: Square
}

export interface PieceFactory {
  create(type: PieceType, color: Color, square: Square): PieceObject
  createInitialPosition(): { group: THREE.Group; pieces: PieceObject[] }
}

export function createPieceFactory(): PieceFactory {
  // 32 peças, 6 geometrias, 2 materiais — tudo compartilhado.
  const geometries = new Map<PieceType, THREE.BufferGeometry>()
  const materials: Record<Color, THREE.MeshStandardMaterial> = {
    white: new THREE.MeshStandardMaterial({
      color: WHITE_COLOR,
      roughness: 0.38,
      metalness: 0.04,
    }),
    black: new THREE.MeshStandardMaterial({
      color: BLACK_COLOR,
      roughness: 0.42,
      metalness: 0.06,
    }),
  }

  function geometryFor(type: PieceType): THREE.BufferGeometry {
    let geometry = geometries.get(type)
    if (!geometry) {
      geometry = buildPieceGeometry(type)
      geometries.set(type, geometry)
    }
    return geometry
  }

  function create(type: PieceType, color: Color, square: Square): PieceObject {
    // O root é o pivô: origem na base da peça, no centro da casa.
    // Toda animação da Fase 2 (inclinar, tombar, investir) opera aqui.
    const root = new THREE.Object3D()
    const { x, z } = squareToWorld(square)
    root.position.set(x, 0, z)
    root.rotation.y = color === 'white' ? 0 : Math.PI
    root.name = `piece:${color}:${type}:${square}`

    const mesh = new THREE.Mesh(geometryFor(type), materials[color])
    mesh.castShadow = true
    mesh.receiveShadow = true
    root.add(mesh)

    return { root, type, color, square }
  }

  function createInitialPosition(): { group: THREE.Group; pieces: PieceObject[] } {
    const group = new THREE.Group()
    group.name = 'pieces'
    const pieces = INITIAL_POSITION.map(({ type, color, square }) => {
      const piece = create(type, color, square)
      group.add(piece.root)
      return piece
    })
    return { group, pieces }
  }

  return { create, createInitialPosition }
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run tests/factory.test.ts`
Esperado: PASS, 10 testes.

- [ ] **Step 5: Montar a cena final em `src/main.ts`**

Substituir o conteúdo inteiro — o bloco de sonda some:

```ts
import { createApp } from './app'
import { createBoard } from './scene/board'
import { createLighting } from './scene/lighting'
import { createCameraRig } from './scene/camera'
import { createPieceFactory } from './scene/pieces/factory'

const canvas = document.querySelector<HTMLCanvasElement>('#app')
if (!canvas) throw new Error('canvas #app não encontrado')

const app = createApp(canvas)
app.scene.add(createLighting())

const board = createBoard()
app.scene.add(board.group)

const factory = createPieceFactory()
const { group: pieceGroup } = factory.createInitialPosition()
app.scene.add(pieceGroup)

const rig = createCameraRig(app.camera, canvas)
app.onFrame((dt) => rig.update(dt))

// Provisório até a Fase 1 ligar o giro ao turno do jogo.
window.addEventListener('keydown', (e) => {
  if (e.key === 'w') rig.faceSide('white')
  if (e.key === 'b') rig.faceSide('black')
})

app.start()
```

- [ ] **Step 6: Verificar o critério de pronto da fase**

```bash
npm run typecheck && npm run test && npm run build
```

Esperado: os três sem erro.

Depois `npm run dev` e conferir:
- 32 peças na posição inicial, brancas do lado +Z (perto da câmera), pretas do lado oposto;
- **as 6 formas são identificáveis à primeira vista, sem legenda** — este é o critério da fase;
- os cavalos se encaram;
- as sombras assentam as peças no tabuleiro;
- órbita, zoom e giro (`w`/`b`) funcionam sem passar por baixo do tabuleiro.

- [ ] **Step 7: Commit**

```bash
git add src/scene/pieces/factory.ts src/main.ts tests/factory.test.ts
git commit -m "feat(pieces): fábrica com pivô na base e posição inicial completa"
```

---

## Fora do escopo desta fase

Regras, seleção por clique, movimento, animação, som, IA. A Fase 1 acrescenta `rules/` sobre `chess.js` e a interação; a Fase 2 acrescenta `director/` e as batalhas.
