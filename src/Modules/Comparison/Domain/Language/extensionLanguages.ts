// The language the editor colours each extension as. A capture, a source
// map and a web manifest are JSON by their spec, and all three carry other
// languages inside their strings: naming them here keeps that from
// deciding what the file is.
export const EXTENSION_LANGUAGES: ReadonlyMap<string, string> = new Map([
  ['js', 'javascript'],
  ['mjs', 'javascript'],
  ['cjs', 'javascript'],
  ['ts', 'typescript'],
  ['tsx', 'typescript'],
  ['jsx', 'javascript'],
  ['json', 'json'],
  ['har', 'json'],
  ['map', 'json'],
  ['webmanifest', 'json'],
  ['css', 'css'],
  ['scss', 'scss'],
  ['html', 'html'],
  ['vue', 'html'],
  ['md', 'markdown'],
  ['py', 'python'],
  ['rs', 'rust'],
  ['go', 'go'],
  ['java', 'java'],
  ['c', 'c'],
  ['h', 'c'],
  ['cpp', 'cpp'],
  ['hpp', 'cpp'],
  ['cs', 'csharp'],
  ['sh', 'shell'],
  ['yml', 'yaml'],
  ['yaml', 'yaml'],
  ['xml', 'xml'],
  ['sql', 'sql'],
  ['ini', 'ini'],
  ['toml', 'ini']
])
