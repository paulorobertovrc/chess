import type { GameEvent } from '../rules/events'
import type { PieceRegistry } from './pieces/registry'

/**
 * Reflete os eventos de um lance na cena, imediatamente.
 *
 * A Fase 2 substitui esta função por timelines do diretor; a assinatura
 * existe para que a troca seja local. A ordem importa: numa captura, a peça
 * defensora sai ANTES de o atacante ocupar a casa.
 */
export function applyEvents(events: GameEvent[], registry: PieceRegistry): void {
  for (const event of events) {
    switch (event.kind) {
      case 'moved':
        registry.move(event.from, event.to)
        break

      case 'captured':
        registry.remove(event.capturedAt)
        registry.move(event.from, event.to)
        break

      case 'castled':
        registry.move(event.kingFrom, event.kingTo)
        registry.move(event.rookFrom, event.rookTo)
        break

      case 'promoted':
        registry.promote(event.square, event.to)
        break

      case 'check':
        // Não muda a cena; a UI é que reage.
        break
    }
  }
}
