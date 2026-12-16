// eslint-plugin-vue-i18n's no-raw-text sees TEMPLATE TEXT only. A string in <script setup>
// or in an ATTRIBUTE EXPRESSION sits outside it, so this reads the whole file.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'

const COPY = /(['"])((?:[A-Z]|\$\{)[^'"`\n\\]*?)\1/g
// A template literal may legitimately contain a quote (`${xs.join(', ')}`).
const TEMPLATE = /`((?:[A-Z]|\$\{)[^`\n]*?)`/g
// The one thing that starts with a capital, holds a space and is not prose.
const SVG_PATH = /^[MmLlHhVvCcSsQqTtAaZz][\d\s.,-]/
// A template literal can open on its interpolation and still be prose: two words is the bar.
const PROSE_AFTER_SLOT = /\}[^${]*[a-z]{2,}\s+[a-z]{2,}/

const isCopy = (text: string): boolean =>
  /\s/.test(text) && !SVG_PATH.test(text) && (!text.startsWith('${') || PROSE_AFTER_SLOT.test(text))

const isComment = (line: string): boolean => /^(\/\/|\*|<!--)/.test(line.trimStart())
// A script tag's attributes are code: `generic="TId extends string"` is a type parameter.
const isScriptTag = (line: string): boolean => line.startsWith('<script')

export function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

function copyInLine(line: string): string[] {
  if (isComment(line) || isScriptTag(line)) return []
  return [...line.matchAll(COPY), ...line.matchAll(TEMPLATE)]
    .flatMap((match) => match.at(-1) ?? [])
    .filter(isCopy)
}

export function copyInScript(file: string, root: string): string[] {
  return readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) =>
      copyInLine(line).map((copy) => `${relative(root, file)}:${String(i + 1)}  ${copy}`)
    )
}
