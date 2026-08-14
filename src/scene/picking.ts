import * as THREE from 'three'
import type { Board } from './board'
import type { PieceRegistry } from './pieces/registry'
import type { Square } from '../rules/types'

export interface Picker {
  /** Casa sob a coordenada normalizada (−1..1 em cada eixo), ou `null`. */
  pickNDC(x: number, y: number): Square | null
}

/** Converte pixel de tela em coordenada normalizada de dispositivo. */
export function toNDC(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  }
}

export function createPicker(
  camera: THREE.Camera,
  board: Board,
  registry: PieceRegistry,
  pieceGroup: THREE.Object3D,
): Picker {
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  return {
    pickNDC(x, y) {
      pointer.set(x, y)
      raycaster.setFromCamera(pointer, camera)

      // Garante matrizes de mundo atualizadas: nada aqui pressupõe que um
      // render() já rodou neste frame (nem em teste, sem loop de render).
      pieceGroup.updateMatrixWorld(true)
      board.group.updateMatrixWorld(true)

      // As peças entram primeiro só por clareza; o raycaster ordena por
      // distância, então quem estiver na frente vence de qualquer forma.
      const hits = raycaster.intersectObjects([pieceGroup, board.group], true)

      for (const hit of hits) {
        const piece = registry.forObject(hit.object)
        if (piece) return piece.square

        const square = hit.object.userData.square as Square | undefined
        if (square) return square
      }
      return null
    },
  }
}
