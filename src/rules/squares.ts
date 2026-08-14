import { FILES, RANKS, type Square } from './types'

export const ALL_SQUARES: readonly Square[] = RANKS.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}`),
)

const SQUARE_SET = new Set(ALL_SQUARES)

export function isSquare(v: string): boolean {
  return SQUARE_SET.has(v)
}
