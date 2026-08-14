import type { PieceType } from '../../rules/types'

/** `[raio, altura]` em unidades de mundo. 1 casa = 1 unidade. */
export type ProfilePoint = readonly [radius: number, height: number]

/** Raio máximo antes de peças vizinhas se tocarem. */
export const MAX_PIECE_RADIUS = 0.4

/** O LatheGeometry exige x > 0; este é o "quase zero" que fecha topo e base. */
const EPS = 0.001

/** Altura FINAL de cada peça montada, detalhes incluídos. */
export const PIECE_HEIGHTS: Record<PieceType, number> = {
  king: 1.0,
  queen: 0.9,
  bishop: 0.78,
  knight: 0.72,
  rook: 0.62,
  pawn: 0.55,
}

const pawn: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.2, 0.0],
  [0.2, 0.035],
  [0.165, 0.06],
  [0.125, 0.1],
  [0.09, 0.15],
  [0.075, 0.23],
  [0.07, 0.29],
  [0.105, 0.325],
  [0.105, 0.35],
  [0.062, 0.375],
  [0.105, 0.415],
  [0.115, 0.46],
  [0.095, 0.515],
  [EPS, 0.55],
]

/** Termina em 0.53: as 6 ameias (0.09 de altura) completam até 0.62. */
const rook: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.23, 0.0],
  [0.23, 0.04],
  [0.19, 0.075],
  [0.155, 0.13],
  [0.15, 0.33],
  [0.165, 0.38],
  [0.165, 0.4],
  [0.21, 0.44],
  [0.21, 0.5],
  [0.19, 0.53],
  [EPS, 0.53],
]

/** Inteiro na revolução — o sulco anelar substitui a fenda da mitra. */
const bishop: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.22, 0.0],
  [0.22, 0.04],
  [0.18, 0.07],
  [0.13, 0.12],
  [0.085, 0.2],
  [0.075, 0.32],
  [0.115, 0.37],
  [0.115, 0.4],
  [0.07, 0.43],
  [0.115, 0.5],
  [0.13, 0.58],
  [0.105, 0.615],
  [0.085, 0.63],
  [0.105, 0.645],
  [0.1, 0.7],
  [0.055, 0.735],
  [0.045, 0.755],
  [EPS, 0.78],
]

/** Termina em 0.82: a coroa de 8 pontas completa até 0.9. */
const queen: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.25, 0.0],
  [0.25, 0.045],
  [0.2, 0.08],
  [0.145, 0.14],
  [0.09, 0.26],
  [0.08, 0.42],
  [0.125, 0.47],
  [0.125, 0.5],
  [0.075, 0.535],
  [0.115, 0.6],
  [0.15, 0.68],
  [0.165, 0.74],
  [0.15, 0.78],
  [0.13, 0.8],
  [0.09, 0.82],
  [EPS, 0.82],
]

/** Termina em 0.87: a cruz completa até 1.0. */
const king: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.26, 0.0],
  [0.26, 0.045],
  [0.21, 0.08],
  [0.15, 0.15],
  [0.095, 0.3],
  [0.085, 0.47],
  [0.13, 0.52],
  [0.13, 0.55],
  [0.08, 0.585],
  [0.12, 0.65],
  [0.155, 0.73],
  [0.16, 0.79],
  [0.135, 0.83],
  [0.075, 0.86],
  [0.075, 0.87],
  [EPS, 0.87],
]

/** Só o pedestal: a cabeça extrudada (`knight.ts`) completa até 0.72. */
const knight: readonly ProfilePoint[] = [
  [EPS, 0.0],
  [0.23, 0.0],
  [0.23, 0.04],
  [0.19, 0.075],
  [0.155, 0.13],
  [0.14, 0.24],
  [0.15, 0.28],
  [0.15, 0.3],
  [EPS, 0.3],
]

export const PROFILES: Record<PieceType, readonly ProfilePoint[]> = {
  pawn,
  rook,
  bishop,
  knight,
  queen,
  king,
}

/** Altura em que o corpo de revolução termina — onde os detalhes se encaixam. */
export function profileTop(type: PieceType): number {
  const profile = PROFILES[type]
  return profile[profile.length - 1][1]
}
