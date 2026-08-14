import { describe, it, expect } from 'vitest'
import { shortestAngleTo, SIDE_AZIMUTH } from '../src/scene/camera'

describe('shortestAngleTo', () => {
  it('devolve o próprio alvo quando já é o caminho curto', () => {
    expect(shortestAngleTo(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2)
  })

  it('escolhe o sentido curto em vez de dar a volta', () => {
    // De 6.0 rad até 0: o alvo equivalente curto é 2π, não 0.
    expect(shortestAngleTo(6.0, 0)).toBeCloseTo(2 * Math.PI)
    // De 3.0 rad até 0: recuar (−3.0) é mais curto que avançar (+3.28).
    expect(shortestAngleTo(3.0, 0)).toBeCloseTo(0)
  })

  it('nunca produz um deslocamento maior que meia volta', () => {
    for (const from of [-7, -3.2, -0.1, 0, 1.5, 3.2, 6.9, 12]) {
      for (const to of [0, Math.PI, -Math.PI / 3]) {
        expect(Math.abs(shortestAngleTo(from, to) - from)).toBeLessThanOrEqual(Math.PI + 1e-9)
      }
    }
  })

  it('mantém equivalência angular com o alvo', () => {
    const result = shortestAngleTo(6.0, 0)
    expect(Math.abs(Math.sin(result))).toBeCloseTo(0)
    expect(Math.cos(result)).toBeCloseTo(1)
  })
})

describe('SIDE_AZIMUTH', () => {
  it('põe brancas e pretas em lados opostos', () => {
    expect(Math.abs(SIDE_AZIMUTH.white - SIDE_AZIMUTH.black)).toBeCloseTo(Math.PI)
  })
})
