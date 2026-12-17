import type { Tool } from './Tool'

export function toolAliases(
  tool: Pick<Tool, 'aliasKey'>,
  translate: (key: string) => string
): string[] {
  return tool.aliasKey === undefined ? [] : [translate(tool.aliasKey)]
}
