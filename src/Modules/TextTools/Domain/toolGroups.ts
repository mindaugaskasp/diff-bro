export interface ToolGroup {
  // A glyph-well identity, never ink.
  readonly hue: string
  readonly labelKey: string
  readonly ids: readonly string[]
}

export const TOOL_GROUPS: readonly ToolGroup[] = [
  { hue: 'encode', labelKey: 'toolGroups.encode', ids: ['base64', 'url'] },
  { hue: 'format', labelKey: 'toolGroups.format', ids: ['json', 'xml', 'lines'] },
  { hue: 'generate', labelKey: 'toolGroups.generate', ids: ['uuid', 'epoch', 'hash'] },
  { hue: 'inspect', labelKey: 'toolGroups.inspect', ids: ['jwt', 'regex'] },
  { hue: 'secure', labelKey: 'toolGroups.secure', ids: ['crypt', 'patch'] }
]
