import * as THREE from 'three'
import { createApp } from './app'
import { createBoard } from './scene/board'
import { createLighting } from './scene/lighting'
import { createCameraRig } from './scene/camera'
import { buildPieceGeometry } from './scene/pieces/build'
import { squareToWorld } from './scene/coords'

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

const probeMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.35 })
const probeTypes = ['pawn', 'rook', 'bishop', 'queen', 'king', 'knight'] as const
const probeFiles = ['b', 'c', 'd', 'e', 'f', 'g']
probeTypes.forEach((type, i) => {
  const mesh = new THREE.Mesh(buildPieceGeometry(type), probeMaterial)
  const at = squareToWorld(`${probeFiles[i]}4`)
  mesh.position.set(at.x, 0, at.z)
  mesh.castShadow = true
  app.scene.add(mesh)
})

app.start()
