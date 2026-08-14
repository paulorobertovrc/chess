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
