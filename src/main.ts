import { createApp } from './app'
import { createBoard } from './scene/board'
import { createLighting } from './scene/lighting'
import { createCameraRig } from './scene/camera'
import { createPieceFactory } from './scene/pieces/factory'
import { createRegistry } from './scene/pieces/registry'
import { createPicker, toNDC } from './scene/picking'
import { createEngine } from './rules/engine'
import { createGame } from './game'
import { createHud } from './ui/hud'
import { createPromotionDialog } from './ui/promotion'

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

const rig = createCameraRig(app.camera, canvas)
app.onFrame((dt) => rig.update(dt))

const promotionContainer = document.querySelector<HTMLElement>('#promotion')
if (!promotionContainer) throw new Error('container #promotion não encontrado')
const promptPromotion = createPromotionDialog(promotionContainer)

const game = createGame({
  engine,
  board,
  registry,
  onChange: refreshHud,
  onTurn: (color) => rig.faceSide(color),
  promptPromotion,
})

refreshHud()

const picker = createPicker(app.camera, board, registry, pieceGroup)

// Só conta como clique se o ponteiro não arrastou: arrastar é orbitar.
let downX = 0
let downY = 0

canvas.addEventListener('pointerdown', (event) => {
  // Só o botão principal conta como início de clique; direito/meio orbitam ou nada fazem.
  if (event.button !== 0) return
  downX = event.clientX
  downY = event.clientY
})

canvas.addEventListener('pointerup', (event) => {
  if (event.button !== 0) return

  const arrastou = Math.hypot(event.clientX - downX, event.clientY - downY) > 5
  if (arrastou) return

  const ndc = toNDC(event.clientX, event.clientY, canvas.getBoundingClientRect())
  game.selectSquare(picker.pickNDC(ndc.x, ndc.y)).catch((err: unknown) => {
    // Falha de reconcile: o motor já aplicou o lance, mas a cena divergiu.
    // Falhar alto de verdade exige que alguém escute — sem isto vira uma
    // rejeição não tratada que ninguém vê.
    console.error(err)
    hud.showFatal('Erro: a cena divergiu do motor — recarregue a página')
  })
})

app.start()
