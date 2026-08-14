import { parseFenPlacement } from '../rules/fen'
import type { PieceRegistry } from './pieces/registry'
import type { Square } from '../rules/types'

function key(p: { type: string; color: string }): string {
  return `${p.color} ${p.type}`
}

/**
 * Compara a cena com o FEN do motor e LANÇA se divergirem.
 *
 * Divergência entre estado lógico e visual é o bug clássico deste tipo de
 * jogo e é silencioso: a partida continua legal enquanto a tela mente.
 * Falhar alto aqui é deliberado.
 */
export function reconcile(registry: PieceRegistry, fen: string): void {
  const esperado = new Map<Square, string>()
  for (const p of parseFenPlacement(fen)) esperado.set(p.square, key(p))

  const atual = new Map<Square, string>()
  for (const p of registry.placement()) atual.set(p.square, key(p))

  const problemas: string[] = []

  for (const [square, valor] of esperado) {
    const encontrado = atual.get(square)
    if (!encontrado) problemas.push(`${square}: esperava ${valor}, cena vazia`)
    else if (encontrado !== valor) {
      problemas.push(`${square}: esperava ${valor}, cena tem ${encontrado}`)
    }
  }

  for (const [square, valor] of atual) {
    if (!esperado.has(square)) {
      problemas.push(`${square}: cena tem ${valor}, motor diz vazio`)
    }
  }

  if (problemas.length > 0) {
    throw new Error(`cena divergiu do motor:\n  ${problemas.join('\n  ')}`)
  }
}
