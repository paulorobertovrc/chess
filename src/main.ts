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
