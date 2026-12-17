import { describe, expect, it } from 'vitest'
import {
  MAX_CAPTURE_SIDE,
  MAX_PREVIEW_HEIGHT,
  MAX_STITCH_HEIGHT,
  MAX_STITCH_PIXELS,
  MIN_CAPTURE_SIDE,
  captureRect,
  imageName,
  pngSize,
  previewSize,
  joinedStrips
} from './captureSubject'

const BOUNDS = { width: 1200, height: 800 }

describe('what a window asks to be photographed', () => {
  it('passes where it already sits inside the page', () => {
    const rect = { x: 260, y: 90, width: 900, height: 640 }
    expect(captureRect(rect, BOUNDS)).toEqual(rect)
  })

  it('is rounded to whole rows', () => {
    expect(captureRect({ x: 10.4, y: 20.6, width: 100.5, height: 200.2 }, BOUNDS)).toEqual({
      x: 10,
      y: 21,
      width: 101,
      height: 200
    })
  })

  it('is cut at the page’s edge, and pulled back to its corner', () => {
    expect(captureRect({ x: 1000, y: 700, width: 5000, height: 5000 }, BOUNDS)).toEqual({
      x: 1000,
      y: 700,
      width: 200,
      height: 100
    })
    expect(captureRect({ x: -50, y: -80, width: 400, height: 300 }, BOUNDS)).toEqual({
      x: 0,
      y: 0,
      width: 400,
      height: 300
    })
  })

  it('is refused where it is no rectangle of finite numbers', () => {
    for (const made of [null, undefined, 'x', 42, [], {}]) {
      expect(captureRect(made, BOUNDS)).toBeNull()
    }
    expect(captureRect({ x: Number.NaN, y: 0, width: 100, height: 100 }, BOUNDS)).toBeNull()
    expect(captureRect({ x: 0, y: 0, width: Infinity, height: 100 }, BOUNDS)).toBeNull()
    expect(captureRect({ x: 0, y: 0, width: 100, height: '100' }, BOUNDS)).toBeNull()
  })

  it('is refused where the page’s own size cannot be used', () => {
    const rect = { x: 0, y: 0, width: 100, height: 100 }
    expect(captureRect(rect, null)).toBeNull()
    expect(captureRect(rect, { width: Number.NaN, height: 800 })).toBeNull()
    expect(captureRect(rect, { width: 800, height: '800' })).toBeNull()
  })

  it('is refused where a side is under the least a picture may be', () => {
    const tiny = MIN_CAPTURE_SIDE - 1
    expect(captureRect({ x: 0, y: 0, width: tiny, height: 400 }, BOUNDS)).toBeNull()
    expect(captureRect({ x: 0, y: 0, width: 400, height: tiny }, BOUNDS)).toBeNull()
    expect(
      captureRect({ x: 0, y: 0, width: MIN_CAPTURE_SIDE, height: MIN_CAPTURE_SIDE }, BOUNDS)
    ).toEqual({ x: 0, y: 0, width: MIN_CAPTURE_SIDE, height: MIN_CAPTURE_SIDE })
  })

  it('is refused where it starts at the page’s edge, with nothing left to take', () => {
    expect(captureRect({ x: 1199, y: 0, width: 900, height: 400 }, BOUNDS)).toBeNull()
    expect(captureRect({ x: 0, y: 799, width: 900, height: 400 }, BOUNDS)).toBeNull()
  })

  it('is capped on each side, however large the page', () => {
    const huge = { width: 40_000, height: 40_000 }
    expect(captureRect({ x: 0, y: 0, width: 30_000, height: 30_000 }, huge)).toEqual({
      x: 0,
      y: 0,
      width: MAX_CAPTURE_SIDE,
      height: MAX_CAPTURE_SIDE
    })
    expect(MAX_CAPTURE_SIDE).toBe(8192)
  })
})

describe('the name a picture is saved under', () => {
  it('is the name given, where it is an ordinary one', () => {
    expect(imageName('Nightly config')).toBe('Nightly config')
  })

  it('holds no separator and starts with no dot, so it cannot leave the folder', () => {
    for (const hostile of ['../../etc/passwd', String.raw`..\..\windows\system32`, '/etc/shadow']) {
      const safe = imageName(hostile)
      expect(safe).not.toMatch(/[\\/]/u)
      expect(safe.startsWith('.')).toBe(false)
    }
    expect([imageName('.hidden'), imageName('a/b')]).toEqual(['hidden', 'a-b'])
  })

  it('holds none of the characters Windows refuses', () => {
    expect(imageName('a:b*c?d"e<f>g|h')).toBe('a-b-c-d-e-f-g-h')
  })

  it('is diff where nothing usable was given', () => {
    for (const empty of ['', '   ', null, undefined, '...', '.']) {
      expect(imageName(empty)).toBe('diff')
    }
  })

  it('is eighty characters at most, without the space around it', () => {
    expect(imageName('x'.repeat(500))).toHaveLength(80)
    expect(imageName('  padded  ')).toBe('padded')
  })
})

// A PNG's first bytes: signature, the length of its header, IHDR, then
// width and height.
function pngHeader(width: number, height: number, tag = 'IHDR'): Buffer {
  const bytes = Buffer.alloc(33)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0)
  bytes.writeUInt32BE(13, 8)
  bytes.write(tag, 12, 'ascii')
  bytes.writeUInt32BE(width, 16)
  bytes.writeUInt32BE(height, 20)
  return bytes
}

describe('the size a PNG says it is', () => {
  it('is read from its header, at any size', () => {
    expect(pngSize(pngHeader(2288, 1274))).toEqual({ width: 2288, height: 1274 })
    expect(pngSize(pngHeader(8192, 8192))).toEqual({ width: 8192, height: 8192 })
  })

  it('is none for bytes that are no PNG header', () => {
    expect(pngSize(pngHeader(10, 10, 'JUNK'))).toBeNull()
  })

  it('is none for bytes that stop before the size, and never read past them', () => {
    expect(pngSize(pngHeader(100, 100).subarray(0, 23))).toBeNull()
    expect(pngSize(pngHeader(100, 100).subarray(0, 24))).toEqual({ width: 100, height: 100 })
    expect(pngSize(Buffer.alloc(0))).toBeNull()
    expect(pngSize(null)).toBeNull()
  })
})

describe('the size a preview is shown at', () => {
  it('is the picture’s own where it is no taller than the most', () => {
    expect(previewSize({ width: 1800, height: 900 })).toBeNull()
    expect(previewSize({ width: 1800, height: MAX_PREVIEW_HEIGHT })).toBeNull()
    expect(previewSize({ width: 1800, height: MAX_PREVIEW_HEIGHT + 1 })).not.toBeNull()
    expect(MAX_PREVIEW_HEIGHT).toBe(4096)
  })

  it('is the most a preview may be tall, in the picture’s own proportions', () => {
    expect(previewSize({ width: 1800, height: 16_384 }, 4096)).toEqual({ width: 450, height: 4096 })
    expect(previewSize({ width: 1000, height: 3000 }, 1000)).toEqual({ width: 333, height: 1000 })
  })

  it('is the most a preview may be wide, where that is the tighter of the two', () => {
    expect(previewSize({ width: 1800, height: 1280 }, 4096, 1440)).toEqual({
      width: 1440,
      height: 1024
    })
    expect(previewSize({ width: 1800, height: 9600 }, 4096, 1440)).toEqual({
      width: 768,
      height: 4096
    })
    expect(previewSize({ width: 1440, height: 900 }, 4096, 1440)).toBeNull()
    expect(previewSize({ width: 4000, height: 1 }, 4096, 1000)).toEqual({ width: 1000, height: 1 })
  })

  it('is never narrower than one pixel', () => {
    expect(previewSize({ width: 2, height: 100_000 }, 4096)).toEqual({ width: 1, height: 4096 })
  })

  it('is none for a size with nothing in it', () => {
    expect(previewSize({ width: 0, height: 9000 })).toBeNull()
    expect(previewSize({ width: 100, height: 0 })).toBeNull()
    expect(previewSize({ width: -5, height: 9000 })).toBeNull()
  })
})

const strip = (
  width: number,
  height: number,
  fill: number
): { ['data']: Buffer; width: number; height: number } => ({
  ['data']: Buffer.alloc(width * height * 4, fill),
  width,
  height
})

describe('the strips of a tall picture, joined', () => {
  it('are one picture, top to bottom', () => {
    const joined = joinedStrips([strip(4, 2, 0x11), strip(4, 3, 0x22)])
    expect(joined).toMatchObject({ width: 4, height: 5 })
    expect(joined?.data).toHaveLength(4 * 5 * 4)
    expect([0, 1, 2, 4].map((row) => joined?.data[row * 4 * 4])).toEqual([0x11, 0x11, 0x22, 0x22])
  })

  it('are the one strip, where there is one', () => {
    expect(joinedStrips([strip(4, 3, 0x33)])).toMatchObject({ width: 4, height: 3 })
  })

  it('are no picture where their widths differ, or one has no rows', () => {
    expect(joinedStrips([strip(4, 2, 0), strip(5, 2, 0)])).toBeNull()
    expect(joinedStrips([strip(4, 2, 0), strip(4, 0, 0)])).toBeNull()
    expect(joinedStrips([strip(0, 2, 0)])).toBeNull()
  })

  it('are no picture where a strip’s rows are not exactly its size', () => {
    expect(joinedStrips([{ ...strip(1, 1, 0), width: 4, height: 2 }])).toBeNull()
    expect(joinedStrips([{ width: 4, height: 2 }])).toBeNull()
  })

  it('are no picture where there are none', () => {
    expect(joinedStrips([])).toBeNull()
    expect(joinedStrips(null)).toBeNull()
    expect(joinedStrips('strips')).toBeNull()
  })

  it('are no picture past the tallest one that may be held, and are not joined to find out', () => {
    const half = strip(4, MAX_STITCH_HEIGHT / 2, 0)
    expect(joinedStrips([half, half])).toMatchObject({ height: MAX_STITCH_HEIGHT })
    expect(joinedStrips([half, half, strip(4, 1, 0)])).toBeNull()
    expect(MAX_STITCH_HEIGHT).toBe(40_000)
  })

  it('are no picture past the most pixels that may be held, however short', () => {
    const wide = { ...strip(1, 1, 0), width: 20_000, height: 8000 }
    expect(wide.width * wide.height).toBeGreaterThan(MAX_STITCH_PIXELS)
    expect(joinedStrips([wide])).toBeNull()
    expect(MAX_STITCH_PIXELS).toBe(80_000_000)
  })
})
