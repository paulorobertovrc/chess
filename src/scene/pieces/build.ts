import * as THREE from 'three'
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'
import { latheFromProfile } from './lathe'
import { PROFILES, PIECE_HEIGHTS, profileTop } from './profiles'
import { buildKnightGeometry } from './knight'
import type { PieceType } from '../../rules/types'

/** Gira e posiciona uma geometria antes do merge. Muta e devolve a mesma instância. */
function placed(
  geometry: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotationY = 0,
): THREE.BufferGeometry {
  if (rotationY !== 0) geometry.rotateY(rotationY)
  geometry.translate(x, y, z)
  return geometry
}

/** Distribui `count` cópias em círculo de raio `radius`, cada uma virada para fora. */
function ring(
  count: number,
  radius: number,
  y: number,
  make: () => THREE.BufferGeometry,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    parts.push(placed(make(), Math.sin(angle) * radius, y, Math.cos(angle) * radius, angle))
  }
  return parts
}

/** Ameias apoiadas no aro da torre, chegando exatamente à altura final. */
function rookCrenellations(): THREE.BufferGeometry[] {
  const height = PIECE_HEIGHTS.rook - profileTop('rook') // 0.09
  const centerY = PIECE_HEIGHTS.rook - height / 2
  return ring(6, 0.16, centerY, () => new THREE.BoxGeometry(0.085, height, 0.06))
}

/** Coroa de 8 pontas mais o orbe central. */
function queenCrown(): THREE.BufferGeometry[] {
  const spikeHeight = PIECE_HEIGHTS.queen - profileTop('queen')
  const centerY = PIECE_HEIGHTS.queen - spikeHeight / 2
  const spikes = ring(8, 0.115, centerY, () => new THREE.ConeGeometry(0.032, spikeHeight, 10))
  const orb = new THREE.SphereGeometry(0.05, 16, 12)
  orb.translate(0, profileTop('queen') - 0.01, 0)
  return [...spikes, orb]
}

function kingCross(): THREE.BufferGeometry[] {
  const top = profileTop('king')
  const crossHeight = PIECE_HEIGHTS.king - top // 0.13
  const vertical = new THREE.BoxGeometry(0.038, crossHeight, 0.038)
  vertical.translate(0, top + crossHeight / 2, 0)
  const horizontal = new THREE.BoxGeometry(0.105, 0.034, 0.038)
  horizontal.translate(0, top + crossHeight * 0.62, 0)
  return [vertical, horizontal]
}

const DETAILS: Partial<Record<PieceType, () => THREE.BufferGeometry[]>> = {
  rook: rookCrenellations,
  queen: queenCrown,
  king: kingCross,
}

export function buildPieceGeometry(type: PieceType): THREE.BufferGeometry {
  if (type === 'knight') return buildKnightGeometry()

  const body = latheFromProfile(PROFILES[type])
  const details = DETAILS[type]?.() ?? []
  if (details.length === 0) return body

  const merged = BufferGeometryUtils.mergeGeometries([body, ...details], false)
  if (!merged) {
    throw new Error(`falha ao fundir a geometria de ${type} — atributos incompatíveis`)
  }
  return merged
}
