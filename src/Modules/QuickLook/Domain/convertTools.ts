// The tools the launcher offers. Each is named by an alias wordier than
// the tool's own label, so that typing "date" finds the epoch tool.
export const CONVERT_TOOLS = [
  { id: 'base64', nameKey: 'tools.alias.base64', panel: 'base64' },
  { id: 'jwt', nameKey: 'tools.alias.jwt', panel: 'jwt' },
  { id: 'url', nameKey: 'tools.alias.url', panel: 'url' },
  { id: 'epoch', nameKey: 'tools.alias.epoch', panel: 'epoch' },
  { id: 'json', nameKey: 'tools.alias.json', panel: 'json' },
  { id: 'xml', nameKey: 'tools.alias.xml', panel: 'xml' },
  { id: 'uuid', nameKey: 'tools.alias.uuid', panel: 'uuid' },
  { id: 'lines', nameKey: 'tools.alias.lines', panel: 'lines' },
  { id: 'hash', nameKey: 'tools.alias.hash', panel: 'hash' },
  { id: 'regex', nameKey: 'tools.alias.regex', panel: 'regex' }
] as const
