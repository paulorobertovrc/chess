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
const probe = new THREE.Mesh(buildPieceGeometry('pawn'), probeMaterial)
const probeAt = squareToWorld('e4')
probe.position.set(probeAt.x, 0, probeAt.z)
probe.castShadow = true
app.scene.add(probe)

app.start()
