import { TOOL_NAME } from './toolName'

// What git names as its default tools now.
export interface Defaults {
  readonly diffTool?: string | undefined
  readonly mergeTool?: string | undefined
}

// The registration undone. The tool sections go whatever they hold; a default
// is cleared only while it still names this app: someone else's is not this
// app's to drop.
export function unregisterVectors({ diffTool, mergeTool }: Defaults = {}): string[][] {
  const defaults = [
    ['diff.tool', diffTool],
    ['merge.tool', mergeTool]
  ]
  const ours = defaults.filter(([, tool]) => tool === TOOL_NAME)
  return [
    ['config', '--global', '--remove-section', `difftool.${TOOL_NAME}`],
    ['config', '--global', '--remove-section', `mergetool.${TOOL_NAME}`],
    ...ours.map(([key]) => ['config', '--global', '--unset', String(key)])
  ]
}
