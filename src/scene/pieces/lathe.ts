import * as THREE from 'three'
import type { ProfilePoint } from './profiles'

const LATHE_SEGMENTS = 48

export function latheFromProfile(
  profile: readonly ProfilePoint[],
  segments = LATHE_SEGMENTS,
): THREE.BufferGeometry {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height))
  return new THREE.LatheGeometry(points, segments)
}
