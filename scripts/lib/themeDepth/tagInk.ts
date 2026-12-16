import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Paint, contrast } from './colour.ts'
import { groupOf } from './groupOf.ts'
import { lowest } from './lowest.ts'
import { relight } from './oklab.ts'
import { resolveToken } from './paintOf.ts'
import { ROOT, THEMES, styleSheet, tokenMapFor } from './palette.ts'

// User-picked tag colours are re-lightened per ground in ui.css, so the result is what is measured.
const TAG_INK_MIN = 3.0
const TAG_LABEL_MIN = 4.5
const INK_LIGHTNESS = /--tag-ink:\s*oklch\(from .+?\s+var\((--[a-z-]+)\)\s+c\s+h\)/
const PALETTE_HEX = /'(#[0-9a-f]{6})'/gi
const GROUNDS = ['--bg', '--bg-panel', '--bg-elevated']

interface TagSurface {
  readonly theme: string
  readonly ground: string
  readonly lightness: number
  readonly surface: Paint
}

interface TagMeasure {
  readonly ratio: number
  readonly theme: string
  readonly ground: string
  readonly hex: string
}

const NONE: TagMeasure = { ratio: Infinity, theme: '', ground: '', hex: '' }

const surfacesFor = (token: string, grounds: readonly string[]): TagSurface[] =>
  THEMES.flatMap((theme) => {
    const map = tokenMapFor(theme)
    const lightness = Number(map[token])
    return grounds.map((ground) => ({
      theme,
      ground,
      lightness,
      surface: resolveToken(ground, map)
    }))
  })

const measuresOn = (surface: TagSurface, palette: readonly string[]): TagMeasure[] =>
  palette.map((hex) => ({
    ratio: contrast(relight(hex, surface.lightness), surface.surface),
    theme: surface.theme,
    ground: surface.ground,
    hex
  }))

function inkCheck(token: string, palette: readonly string[]): string[] {
  const surfaces = surfacesFor(token, GROUNDS)
  const failures = surfaces.flatMap((surface) =>
    Number.isFinite(surface.lightness)
      ? measuresOn(surface, palette)
          .filter((measure) => measure.ratio < TAG_INK_MIN)
          .map(
            ({ theme, hex, ground, ratio }) =>
              `${theme}: tag ${hex} on ${ground} inks to ${ratio.toFixed(2)} < ${String(TAG_INK_MIN)} (tag-ink)`
          )
      : [`${surface.theme}: ${token} is not a number (tag-ink)`]
  )
  const measured = surfaces.filter((surface) => Number.isFinite(surface.lightness))
  const worst = lowest(
    measured.flatMap((surface) => measuresOn(surface, palette)),
    NONE
  )
  console.log(
    `tag ink (OKLCH lightness ${token}): worst ${worst.ratio.toFixed(2)} — ` +
      `${worst.theme} ${worst.hex} on ${worst.ground}, floor ${String(TAG_INK_MIN)}`
  )
  return failures
}

// A picked chip is ink filled under a --bg label, and its hover inverts that: text either way.
function labelCheck(token: string, palette: readonly string[]): string[] {
  const measures = surfacesFor(token, ['--bg']).flatMap((surface) => measuresOn(surface, palette))
  const worst = lowest(measures, NONE)
  console.log(
    `tag label (picked fill / hover invert): worst ${worst.ratio.toFixed(2)} — ` +
      `${worst.theme} ${worst.hex}, floor ${String(TAG_LABEL_MIN)}\n`
  )
  return measures
    .filter((measure) => measure.ratio < TAG_LABEL_MIN)
    .map(
      ({ theme, hex, ratio }) =>
        `${theme}: tag ${hex} label/fill against --bg is ${ratio.toFixed(2)} < ${String(TAG_LABEL_MIN)} (tag-label)`
    )
}

export function tagInkFailures(): string[] {
  const inkToken = INK_LIGHTNESS.exec(styleSheet('ui.css'))
  const paletteSource = join(ROOT, 'src/Modules/Snippets/Domain/Tag/tagPalette.ts')
  const palette = [...readFileSync(paletteSource, 'utf8').matchAll(PALETTE_HEX)].map((match) =>
    groupOf(match, 1)
  )
  const missing = [
    ...(inkToken ? [] : ['ui.css: no --tag-ink oklch(from …) to check']),
    ...(palette.length < 5 ? ['tagPalette.ts: no tag palette to check'] : [])
  ]
  if (!inkToken || missing.length > 0) return missing
  const token = groupOf(inkToken, 1)
  return [...inkCheck(token, palette), ...labelCheck(token, palette)]
}
