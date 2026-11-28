import { describe, expect, it } from 'vitest'
import { isAmericanoSize, planGroupSizes } from './sizing'

describe('planGroupSizes', () => {
  it.each([
    [0, [], 0],
    [3, [], 3],
    [4, [4], 0],
    [5, [5], 0],
    [6, [6], 0],
    [7, [7], 0],
    [8, [4, 4], 0],
    [9, [4, 5], 0],
    [10, [4, 6], 0],
    [11, [4, 7], 0],
    [29, [4, 4, 4, 4, 4, 4, 5], 0],
    [30, [4, 4, 4, 4, 4, 4, 6], 0],
  ])('%i players -> %j with %i sitting out', (n, sizes, bench) => {
    expect(planGroupSizes(n)).toEqual({ sizes, bench })
  })

  it('places everyone from 4 up: fours plus at most one 5–7 americano', () => {
    for (let n = 4; n <= 60; n++) {
      const { sizes, bench } = planGroupSizes(n)
      expect(bench).toBe(0)
      expect(sizes.every((s) => s === 4 || isAmericanoSize(s))).toBe(true)
      expect(sizes.filter(isAmericanoSize).length).toBeLessThanOrEqual(1)
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n)
    }
  })

  it.each([
    [4, 1, [4], 0],
    [5, 1, [5], 0],
    [7, 1, [7], 0],
    [9, 1, [7], 2],
    [9, 2, [4, 5], 0],
    [11, 2, [4, 7], 0],
    [13, 2, [4, 7], 2],
    [8, 0, [], 8],
  ])('%i players on %i court(s) -> %j with %i sitting out', (n, courts, sizes, bench) => {
    expect(planGroupSizes(n, true, courts)).toEqual({ sizes, bench })
  })

  it('never uses more groups than courts', () => {
    for (let courts = 0; courts <= 4; courts++) {
      for (let n = 0; n <= 30; n++) {
        expect(planGroupSizes(n, true, courts).sizes.length).toBeLessThanOrEqual(courts)
        expect(planGroupSizes(n, false, courts).sizes.length).toBeLessThanOrEqual(courts)
      }
    }
  })

  it('without americanos, only fours are made', () => {
    expect(planGroupSizes(10, false)).toEqual({ sizes: [4, 4], bench: 2 })
    expect(planGroupSizes(7, false)).toEqual({ sizes: [4], bench: 3 })
  })
})
