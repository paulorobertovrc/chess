import { FILES, type Color, type PieceType, type Square } from './types'

const PIECE_BY_LETTER: Record<string, PieceType> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

export interface Placement {
  square: Square
  type: PieceType
  color: Color
}

/**
 * Lê apenas o campo de peças do FEN (o primeiro). Puro: não conhece `three`
 * nem regras — serve para conferir a cena contra o motor.
 */
export function parseFenPlacement(fen: string): Placement[] {
  const ranks = fen.split(' ')[0].split('/')
  if (ranks.length !== 8) {
    throw new Error(`FEN com ${ranks.length} fileiras, esperava 8: ${fen}`)
  }

  const placement: Placement[] = []

  ranks.forEach((row, rowIndex) => {
    // A primeira fileira do FEN é a oitava do tabuleiro.
    const rank = 8 - rowIndex
    let fileIndex = 0

    for (const char of row) {
      if (char >= '1' && char <= '8') {
        fileIndex += Number(char)
        continue
      }
      const type = PIECE_BY_LETTER[char.toLowerCase()]
      if (!type) throw new Error(`letra de peça desconhecida no FEN: ${char}`)
      if (fileIndex > 7) throw new Error(`fileira ${rank} excede 8 colunas: ${row}`)

      placement.push({
        square: `${FILES[fileIndex]}${rank}`,
        type,
        color: char === char.toUpperCase() ? 'white' : 'black',
      })
      fileIndex += 1
    }
  })

  return placement
}
