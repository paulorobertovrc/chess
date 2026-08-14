import * as THREE from 'three'
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'
import { latheFromProfile } from './lathe'
import { PROFILES, PIECE_HEIGHTS } from './profiles'

/** Espessura da cabeça: o cavalo é achatado, como numa peça real. */
const HEAD_THICKNESS = 0.15

/**
 * Silhueta lateral da cabeça, no plano XY.
 * Origem no encaixe com o pedestal; focinho em +X; topo das orelhas em +Y (0.44).
 */
function knightSilhouette(): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-0.13, 0.0) // base traseira
  shape.lineTo(0.11, 0.0) // base dianteira
  shape.quadraticCurveTo(0.14, 0.06, 0.15, 0.13) // peito
  shape.quadraticCurveTo(0.2, 0.2, 0.23, 0.27) // pescoço avançando
  shape.quadraticCurveTo(0.25, 0.31, 0.21, 0.33) // focinho
  shape.quadraticCurveTo(0.15, 0.35, 0.1, 0.34) // queixo
  shape.quadraticCurveTo(0.04, 0.36, 0.02, 0.41) // testa
  shape.lineTo(-0.01, 0.38) // entre as orelhas
  shape.lineTo(-0.04, 0.44) // orelha
  shape.lineTo(-0.07, 0.36) // atrás da orelha
  shape.quadraticCurveTo(-0.13, 0.3, -0.15, 0.2) // crina
  shape.quadraticCurveTo(-0.16, 0.1, -0.13, 0.0) // nuca até a base
  shape.closePath()
  return shape
}

function knightHeadGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(knightSilhouette(), {
    depth: HEAD_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 12,
    steps: 1,
  })
  // A extrusão vai de z=0 a z=depth: centralizar na espessura.
  geometry.translate(0, 0, -HEAD_THICKNESS / 2)
  // Focinho de +X para −Z; a silhueta passa a ser vista de lado.
  geometry.rotateY(Math.PI / 2)

  // O bisel da extrusão expande a bounding box além dos pontos da silhueta
  // (a silhueta sozinha chega a y=0.44, mas o bisel empurra o topo mais alto
  // e a base ligeiramente abaixo de y=0). Por isso a translação vertical é
  // derivada da bounding box real já transformada, não de um número fixo:
  // isso faz o topo da peça montada cair exatamente em PIECE_HEIGHTS.knight
  // e absorve o bisel automaticamente, inclusive se a silhueta mudar depois.
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box) throw new Error('sem bounding box para a cabeça do cavalo')
  geometry.translate(0, PIECE_HEIGHTS.knight - box.max.y, 0)
  return geometry
}

export function buildKnightGeometry(): THREE.BufferGeometry {
  const base = latheFromProfile(PROFILES.knight)
  const head = knightHeadGeometry()

  // ExtrudeGeometry e LatheGeometry podem divergir em atributos; normalizar
  // antes do merge evita o `null` silencioso do mergeGeometries.
  const parts = [base, head].map((g) => {
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    }
    return g.index ? g.toNonIndexed() : g
  })

  const merged = BufferGeometryUtils.mergeGeometries(parts, false)
  if (!merged) {
    throw new Error('falha ao fundir a geometria do cavalo — atributos incompatíveis')
  }
  return merged
}
