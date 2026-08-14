import * as THREE from 'three'
import { latheFromProfile } from './lathe'
import { PROFILES } from './profiles'
import type { PieceType } from '../../rules/types'

export function buildPieceGeometry(type: PieceType): THREE.BufferGeometry {
  return latheFromProfile(PROFILES[type])
}
