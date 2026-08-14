// three 0.185.1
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

  // Comparar contra as últimas dimensões CSS observadas, não contra o
  // drawing buffer: o Three.js define canvas.width = clientWidth * pixelRatio,
  // então comparar com clientWidth seria sempre diferente sob devicePixelRatio > 1
  // e reconstruiria o buffer WebGL a cada frame.
  let lastWidth = 0
  let lastHeight = 0

  function resize(): void {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    // Aba oculta ou canvas ainda sem layout: w/h podem ser 0, o que geraria
    // aspect = NaN.
    if (w === 0 || h === 0) return
    if (w !== lastWidth || h !== lastHeight) {
      lastWidth = w
      lastHeight = h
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
