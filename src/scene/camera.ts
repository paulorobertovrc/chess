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
    // Enquanto o giro anima, update() escreve camera.position a cada frame;
    // deixar o rotate ligado faria o arrasto do mouse ser descartado sem
    // aviso a cada frame. Desligar aqui e religar ao terminar o giro.
    controls.enableRotate = false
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
      if (flipElapsed >= FLIP_DURATION) controls.enableRotate = true
    }
    controls.update()
  }

  return { controls, faceSide, update }
}
