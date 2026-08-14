import { FILES, type File, type Square } from '../rules/types'
// ALL_SQUARES e isSquare são álgebra pura de casas — pertencem ao domínio
// (src/rules/), não à cena. Reexportados aqui só para não quebrar quem
// ainda importa de scene/coords; consumidores novos devem importar direto
// de rules/squares.
import { ALL_SQUARES, isSquare } from '../rules/squares'

export { ALL_SQUARES, isSquare }

/** Metade do lado do tabuleiro, em unidades de mundo (1 casa = 1 unidade). */
const HALF = 4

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
