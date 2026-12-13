import { sortDeep } from './sortDeep'

export type JsonMode = 'pretty' | 'minify' | 'sort'

const INDENT = 2

export function stringifyJson(tree: unknown, mode: JsonMode = 'pretty'): string {
  if (tree === undefined) return ''
  if (mode === 'minify') return JSON.stringify(tree)
  return JSON.stringify(mode === 'sort' ? sortDeep(tree) : tree, null, INDENT)
}
