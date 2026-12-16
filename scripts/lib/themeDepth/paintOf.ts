import { type Paint, TRANSPARENT, blend, parseHex } from './colour.ts'
import { groupOf } from './groupOf.ts'
import type { TokenMap } from './tokenBlocks.ts'

const VAR = /^var\((--[a-z0-9-]+)\)$/i
const MIX = /^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\)$/i

export function resolveToken(
  name: string,
  map: TokenMap,
  seen: ReadonlySet<string> = new Set()
): Paint {
  if (seen.has(name)) throw new Error(`cycle at ${name}`)
  const declared = map[name]
  if (declared === undefined) throw new Error(`missing ${name}`)
  return paintOf(declared, map, new Set([...seen, name]))
}

function mixOf(mix: RegExpExecArray, map: TokenMap, seen: ReadonlySet<string>): Paint {
  const left = paintOf(groupOf(mix, 1), map, seen)
  const right = paintOf(groupOf(mix, 3), map, seen)
  return blend(left, right, Number(groupOf(mix, 2)) / 100)
}

export function paintOf(written: string, map: TokenMap, seen: ReadonlySet<string>): Paint {
  const text = written.trim()
  if (text === 'transparent') return TRANSPARENT
  if (text.startsWith('#')) return parseHex(text)
  const reference = VAR.exec(text)
  if (reference) return resolveToken(groupOf(reference, 1), map, seen)
  const mix = MIX.exec(text)
  if (mix) return mixOf(mix, map, seen)
  throw new Error(`cannot evaluate "${text}"`)
}
