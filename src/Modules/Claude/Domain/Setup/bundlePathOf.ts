// The .app a packaged executable lives in, or null for a bare binary.
export function bundlePathOf(execPath: string): string | null {
  const found = /\.app\/Contents\/MacOS\/[^/]+$/.exec(execPath)
  return found ? execPath.slice(0, found.index + '.app'.length) : null
}
