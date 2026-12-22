// A Mermaid id is a bare word; anything else would end the token.
export function bareDiagramId(raw: string): string {
  const bare = raw.replaceAll(/[^A-Za-z0-9_]/gu, '_')
  return bare === '' ? 'n' : bare
}
