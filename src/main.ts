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
