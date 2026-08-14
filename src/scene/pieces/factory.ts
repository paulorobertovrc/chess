import * as THREE from 'three'
import { buildPieceGeometry } from './build'
import { squareToWorld } from '../coords'
import { FILES, type Color, type PieceType, type Square } from '../../rules/types'

const WHITE_COLOR = 0xe9e2d3
const BLACK_COLOR = 0x2f2b33

const BACK_RANK: readonly PieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
]

export const INITIAL_POSITION: ReadonlyArray<{
  square: Square
  type: PieceType
  color: Color
}> = FILES.flatMap((file, i) => [
  { square: `${file}1`, type: BACK_RANK[i], color: 'white' as const },
  { square: `${file}2`, type: 'pawn' as const, color: 'white' as const },
  { square: `${file}7`, type: 'pawn' as const, color: 'black' as const },
  { square: `${file}8`, type: BACK_RANK[i], color: 'black' as const },
])

export interface PieceObject {
  root: THREE.Object3D
  type: PieceType
  color: Color
  square: Square
}

export interface PieceFactory {
  create(type: PieceType, color: Color, square: Square): PieceObject
  createInitialPosition(): { group: THREE.Group; pieces: PieceObject[] }
}

export function createPieceFactory(): PieceFactory {
  // 32 peças, 6 geometrias, 2 materiais — tudo compartilhado.
  const geometries = new Map<PieceType, THREE.BufferGeometry>()
  const materials: Record<Color, THREE.MeshStandardMaterial> = {
    white: new THREE.MeshStandardMaterial({
      color: WHITE_COLOR,
      roughness: 0.38,
      metalness: 0.04,
    }),
    black: new THREE.MeshStandardMaterial({
      color: BLACK_COLOR,
      roughness: 0.42,
      metalness: 0.06,
    }),
  }

  function geometryFor(type: PieceType): THREE.BufferGeometry {
    let geometry = geometries.get(type)
    if (!geometry) {
      geometry = buildPieceGeometry(type)
      geometries.set(type, geometry)
    }
    return geometry
  }

  function create(type: PieceType, color: Color, square: Square): PieceObject {
    // O root é o pivô: origem na base da peça, no centro da casa.
    // Toda animação da Fase 2 (inclinar, tombar, investir) opera aqui.
    const root = new THREE.Object3D()
    const { x, z } = squareToWorld(square)
    root.position.set(x, 0, z)
    root.rotation.y = color === 'white' ? 0 : Math.PI
    root.name = `piece:${color}:${type}:${square}`

    const mesh = new THREE.Mesh(geometryFor(type), materials[color])
    mesh.castShadow = true
    mesh.receiveShadow = true
    root.add(mesh)

    const piece: PieceObject = { root, type, color, square }
    // O raycast acerta o mesh filho; é por aqui que ele volta à peça.
    root.userData.piece = piece
    return piece
  }

  function createInitialPosition(): { group: THREE.Group; pieces: PieceObject[] } {
    const group = new THREE.Group()
    group.name = 'pieces'
    const pieces = INITIAL_POSITION.map(({ type, color, square }) => {
      const piece = create(type, color, square)
      group.add(piece.root)
      return piece
    })
    return { group, pieces }
  }

  return { create, createInitialPosition }
}
