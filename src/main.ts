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
