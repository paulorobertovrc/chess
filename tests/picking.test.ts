import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { createBoard } from '../src/scene/board'
import { createPieceFactory } from '../src/scene/pieces/factory'
import { createRegistry } from '../src/scene/pieces/registry'
import { createPicker, toNDC } from '../src/scene/picking'
import { squareToWorld } from '../src/scene/coords'

function setup() {
  const board = createBoard()
  const factory = createPieceFactory()
  const { group, pieces } = factory.createInitialPosition()
  const registry = createRegistry(pieces, group, factory)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  camera.position.set(0, 12, 0.001)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()

  return { board, group, registry, camera, picker: createPicker(camera, board, registry, group) }
}

/** Coordenada normalizada correspondente ao centro de uma casa. */
function ndcOfSquare(camera: THREE.Camera, square: string, y = 0): { x: number; y: number } {
  const { x, z } = squareToWorld(square)
  const projected = new THREE.Vector3(x, y, z).project(camera)
  return { x: projected.x, y: projected.y }
}

describe('toNDC', () => {
  const rect = { left: 100, top: 50, width: 800, height: 400 }

  it('põe o centro do canvas na origem', () => {
    expect(toNDC(500, 250, rect)).toEqual({ x: 0, y: 0 })
  })

  it('põe o canto superior esquerdo em (-1, 1)', () => {
    expect(toNDC(100, 50, rect)).toEqual({ x: -1, y: 1 })
  })

  it('põe o canto inferior direito em (1, -1)', () => {
    expect(toNDC(900, 450, rect)).toEqual({ x: 1, y: -1 })
  })
})

describe('createPicker', () => {
  it('acerta uma casa vazia', () => {
    const { picker, camera } = setup()
    const ndc = ndcOfSquare(camera, 'e4')
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('e4')
  })

  it('acerta a casa de uma peça quando o raio bate na peça', () => {
    const { picker, camera } = setup()
    const ndc = ndcOfSquare(camera, 'd1', 0.3)
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('d1')
  })

  it('acerta casas dos dois lados do tabuleiro', () => {
    const { picker, camera } = setup()
    for (const square of ['a1', 'h1', 'a8', 'h8', 'd5']) {
      const ndc = ndcOfSquare(camera, square)
      expect(picker.pickNDC(ndc.x, ndc.y), square).toBe(square)
    }
  })

  it('devolve null fora do tabuleiro', () => {
    const { picker } = setup()
    expect(picker.pickNDC(-0.999, 0.999)).toBeNull()
  })

  it('cai para a casa quando a peça daquela casa foi removida', () => {
    // O root da peça capturada sai do grafo, mas o `userData.piece` continua
    // existindo nela: o registro é quem decide que ela não conta mais.
    const { picker, camera, registry } = setup()
    registry.remove('d1')
    const ndc = ndcOfSquare(camera, 'd1')
    expect(picker.pickNDC(ndc.x, ndc.y)).toBe('d1')
  })
})
