import { describe, expect, it } from 'vitest'
import { asciiCellInk } from '../components/ui/ascii-art-canvas'

const contrast = 100
const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast))
const tint = { r: 255, g: 126, b: 79, opacity: 0.63 }

describe('asciiCellInk', () => {
  it('keeps the login hero block order', () => {
    const dark = asciiCellInk(0, 0, 0, contrastFactor, -71, false, tint, 5)
    const mid = asciiCellInk(180, 90, 40, contrastFactor, -71, false, tint, 5)
    const bright = asciiCellInk(255, 255, 255, contrastFactor, -71, false, tint, 5)

    expect(dark.charIdx).toBe(1)
    expect(mid.charIdx).toBe(2)
    expect(bright.charIdx).toBe(3)
    expect(Math.round(mid.r)).toBe(225)
    expect(Math.round(mid.g)).toBe(79)
    expect(Math.round(mid.b)).toBe(50)
    expect(Math.round(bright.r)).toBe(255)
    expect(Math.round(bright.g)).toBe(174)
    expect(Math.round(bright.b)).toBe(144)
  })
})
