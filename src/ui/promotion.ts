import type { Color, PieceType } from '../rules/types'

const ESCOLHAS: PieceType[] = ['queen', 'rook', 'bishop', 'knight']

const SIMBOLO: Record<Color, Record<string, string>> = {
  white: { queen: '♕', rook: '♖', bishop: '♗', knight: '♘' },
  black: { queen: '♛', rook: '♜', bishop: '♝', knight: '♞' },
}

const NOME: Record<string, string> = {
  queen: 'Dama',
  rook: 'Torre',
  bishop: 'Bispo',
  knight: 'Cavalo',
}

/**
 * Devolve uma função que abre o diálogo e resolve com a peça escolhida.
 * Não há como cancelar: a promoção é obrigatória, e o lance já foi aceito
 * pelo motor no momento em que o jogador clicou no destino.
 */
export function createPromotionDialog(
  container: HTMLElement,
): (color: Color) => Promise<PieceType> {
  return (color) =>
    new Promise<PieceType>((resolve) => {
      container.replaceChildren()
      container.hidden = false

      const titulo = document.createElement('p')
      titulo.className = 'promotion-title'
      titulo.textContent = 'Promover para'
      container.appendChild(titulo)

      const linha = document.createElement('div')
      linha.className = 'promotion-choices'

      for (const type of ESCOLHAS) {
        const botao = document.createElement('button')
        botao.type = 'button'
        botao.title = NOME[type]
        botao.setAttribute('aria-label', NOME[type])
        botao.textContent = SIMBOLO[color][type]
        botao.addEventListener(
          'click',
          () => {
            container.hidden = true
            container.replaceChildren()
            resolve(type)
          },
          { once: true },
        )
        linha.appendChild(botao)
      }

      container.appendChild(linha)
      linha.querySelector('button')?.focus()
    })
}
