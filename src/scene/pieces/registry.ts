import * as THREE from 'three'
import type { PieceFactory, PieceObject } from './factory'
import { squareToWorld } from '../coords'
import type { Color, PieceType, Square } from '../../rules/types'

export interface PieceRegistry {
  /** Peça naquela casa, ou `null` se estiver vazia. */
  at(square: Square): PieceObject | null
  /** Sobe a hierarquia a partir de um objeto atingido pelo raycast. */
  forObject(object: THREE.Object3D): PieceObject | null
  move(from: Square, to: Square): void
  remove(square: Square): PieceObject
  /** Troca a peça da casa por outra do mesmo lado. Devolve a nova. */
  promote(square: Square, type: PieceType): PieceObject
  placement(): Array<{ square: Square; type: PieceType; color: Color }>
}

export function createRegistry(
  pieces: PieceObject[],
  group: THREE.Group,
  factory: PieceFactory,
): PieceRegistry {
  const bySquare = new Map<Square, PieceObject>()
  for (const piece of pieces) bySquare.set(piece.square, piece)

  function at(square: Square): PieceObject | null {
    return bySquare.get(square) ?? null
  }

  function require(square: Square): PieceObject {
    const piece = bySquare.get(square)
    if (!piece) throw new Error(`nenhuma peça em ${square}`)
    return piece
  }

  function forObject(object: THREE.Object3D): PieceObject | null {
    let current: THREE.Object3D | null = object
    while (current) {
      const piece = current.userData.piece as PieceObject | undefined
      // Só conta se ainda estiver no tabuleiro: peça capturada sai do índice.
      if (piece && bySquare.get(piece.square) === piece) return piece
      current = current.parent
    }
    return null
  }

  function place(piece: PieceObject, square: Square): void {
    const { x, z } = squareToWorld(square)
    piece.root.position.set(x, 0, z)
    piece.square = square
    piece.root.name = `piece:${piece.color}:${piece.type}:${square}`
    bySquare.set(square, piece)
  }

  return {
    at,
    forObject,

    move(from, to) {
      const piece = require(from)
      if (bySquare.has(to)) {
        // Falha alto: capturar é remover primeiro. Empilhar duas peças na
        // mesma casa corromperia o índice em silêncio.
        throw new Error(`casa ${to} ocupada — remova a peça capturada antes de mover`)
      }
      bySquare.delete(from)
      place(piece, to)
    },

    remove(square) {
      const piece = require(square)
      bySquare.delete(square)
      group.remove(piece.root)
      return piece
    },

    promote(square, type) {
      const antiga = require(square)
      bySquare.delete(square)
      group.remove(antiga.root)

      const nova = factory.create(type, antiga.color, square)
      group.add(nova.root)
      bySquare.set(square, nova)
      return nova
    },

    placement() {
      return [...bySquare.values()].map(({ square, type, color }) => ({
        square,
        type,
        color,
      }))
    },
  }
}
