// The renderer/main fence (hard rule 3). Shared rather than repeated because
// no-restricted-imports is REPLACED, not merged, by a later block — a config
// that re-sets it for a subdirectory silently drops this ban for those files.
interface ImportBan {
  readonly name: string
  readonly message: string
}

const importBans = (names: readonly string[], message: string): ImportBan[] =>
  names.flatMap((name) => [name, `node:${name}`]).map((name) => ({ name, message }))

export const SOCKET_MODULES = importBans(
  ['net', 'dgram'],
  'Sockets live only in src/Modules/LAN/Infrastructure, which binds to private interfaces (hard rule 1).'
)

export const WEB_MODULES = importBans(
  ['http', 'https', 'http2', 'tls'],
  'DiffBro makes no web requests and runs no web server (hard rule 1).'
)

export const HTML_SINK_MESSAGE =
  'Markup reaches the page only through Vue text interpolation (hard rule 8).'

export const HTML_SINKS = ['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({
  property,
  message: HTML_SINK_MESSAGE
}))

export const NO_NODE_IN_RENDERER = {
  paths: [
    {
      name: 'electron',
      message: 'Renderer code must use window.api (preload), never electron directly.'
    }
  ],
  patterns: [
    {
      group: [
        'node:*',
        'fs',
        'fs/*',
        'path',
        'crypto',
        'child_process',
        'os',
        'net',
        'http',
        'https'
      ],
      message: 'Node built-ins are main-process only. Add an IPC handler instead.'
    }
  ]
}
