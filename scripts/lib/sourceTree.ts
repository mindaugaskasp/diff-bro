import { readdirSync } from 'node:fs'
import { join } from 'node:path'

export function filesUnder(
  root: string,
  dirs: readonly string[],
  extensions: readonly string[]
): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const relativePath = `${dir}/${entry.name}`
      if (entry.isDirectory()) return walk(relativePath)
      return extensions.some((extension) => entry.name.endsWith(extension)) ? [relativePath] : []
    })
  return dirs.flatMap(walk).toSorted()
}
