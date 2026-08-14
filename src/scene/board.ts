import * as THREE from 'three'
import { squareToWorld } from './coords'
import { ALL_SQUARES, isSquare } from '../rules/squares'
import type { Square } from '../rules/types'

export type HighlightKind = 'selected' | 'move' | 'capture'

const LIGHT_SQUARE = 0xdcc9a8
const DARK_SQUARE = 0x6b4a33
const FRAME_COLOR = 0x3d2a1d
const SQUARE_THICKNESS = 0.2

const HIGHLIGHT: Record<HighlightKind, number> = {
  selected: 0x3b6fd4,
  move: 0x2f9e57,
  capture: 0xb63030,
}

export interface Board {
  group: THREE.Group
  squareMesh(square: Square): THREE.Mesh
  setHighlight(square: Square, kind: HighlightKind | null): void
  clearHighlights(): void
}

function isLightSquare(square: Square): boolean {
  const fileIndex = square.charCodeAt(0) - 'a'.charCodeAt(0)
  const rankIndex = Number(square[1]) - 1
  // a1 (0,0) é escura: soma ímpar → clara.
  return (fileIndex + rankIndex) % 2 === 1
}

export function createBoard(): Board {
  const group = new THREE.Group()
  group.name = 'board'

  const meshes = new Map<Square, THREE.Mesh>()
  const highlighted = new Set<Square>()

  // Geometria compartilhada; material individual por casa — é o que permite
  // acender uma casa sozinha sem clonar material sob demanda.
  const squareGeometry = new THREE.BoxGeometry(1, SQUARE_THICKNESS, 1)

  for (const square of ALL_SQUARES) {
    const material = new THREE.MeshStandardMaterial({
      color: isLightSquare(square) ? LIGHT_SQUARE : DARK_SQUARE,
      roughness: 0.75,
      metalness: 0.0,
    })
    const mesh = new THREE.Mesh(squareGeometry, material)
    const { x, z } = squareToWorld(square)
    mesh.position.set(x, -SQUARE_THICKNESS / 2, z)
    mesh.receiveShadow = true
    mesh.name = `square:${square}`
    mesh.userData.square = square
    group.add(mesh)
    meshes.set(square, mesh)
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(9, SQUARE_THICKNESS, 9),
    new THREE.MeshStandardMaterial({ color: FRAME_COLOR, roughness: 0.8 }),
  )
  frame.position.set(0, -SQUARE_THICKNESS / 2 - 0.02, 0)
  frame.receiveShadow = true
  frame.name = 'frame'
  group.add(frame)

  function squareMesh(square: Square): THREE.Mesh {
    const mesh = meshes.get(square)
    if (!mesh) throw new Error(`casa inválida: ${square}`)
    return mesh
  }

  function setHighlight(square: Square, kind: HighlightKind | null): void {
    if (!isSquare(square)) throw new Error(`casa inválida: ${square}`)
    const material = squareMesh(square).material as THREE.MeshStandardMaterial
    if (kind === null) {
      material.emissive.setHex(0x000000)
      material.emissiveIntensity = 1
      highlighted.delete(square)
      return
    }
    material.emissive.setHex(HIGHLIGHT[kind])
    material.emissiveIntensity = 0.55
    highlighted.add(square)
  }

  function clearHighlights(): void {
    for (const square of [...highlighted]) setHighlight(square, null)
  }

  return { group, squareMesh, setHighlight, clearHighlights }
}
