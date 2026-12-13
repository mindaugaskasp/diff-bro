import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compileTemplate, parse } from 'vue/compiler-sfc'

const SRC = join(__dirname, '../../src')
// Every folder a component can live in: a move out of one must not drop it from this check.
const ROOTS = ['renderer/src', 'Modules', 'App', 'Shared'].map((folder) => join(SRC, folder))

function vueFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.name.endsWith('.vue') ? [path] : []
  })
}

// A production build skips some template checks (a <transition> with two
// children among them), so an error only the dev build reports could ship.
describe('every component template', () => {
  it.each(ROOTS.flatMap(vueFiles).map((path) => [relative(SRC, path), path]))(
    '%s compiles without errors',
    (_name, path) => {
      const { descriptor } = parse(readFileSync(path, 'utf8'), { filename: path })
      if (!descriptor.template) return
      const { errors } = compileTemplate({
        source: descriptor.template.content,
        filename: path,
        id: 'test',
        isProd: false
      })
      expect(errors.map(String)).toEqual([])
    }
  )
})
