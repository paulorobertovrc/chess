import { FILES, RANKS, type File, type Square } from '../rules/types'

/** Metade do lado do tabuleiro, em unidades de mundo (1 casa = 1 unidade). */
const HALF = 4

export const ALL_SQUARES: readonly Square[] = RANKS.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}`),
)

const SQUARE_SET = new Set(ALL_SQUARES)

export function isSquare(v: string): boolean {
  return SQUARE_SET.has(v)
}

export function squareToWorld(square: Square): { x: number; z: number } {
  if (!isSquare(square)) throw new Error(`casa inválida: ${square}`)
  const fileIndex = FILES.indexOf(square[0] as File)
  const rankIndex = Number(square[1]) - 1
  return {
    x: fileIndex - HALF + 0.5,
    z: HALF - 0.5 - rankIndex,
  }
}

export function worldToSquare(x: number, z: number): Square | null {
  const fileIndex = Math.floor(x + HALF)
  const rankIndex = Math.floor(HALF - z)
  if (fileIndex < 0 || fileIndex > 7 || rankIndex < 0 || rankIndex > 7) return null
  return `${FILES[fileIndex]}${rankIndex + 1}`
}
