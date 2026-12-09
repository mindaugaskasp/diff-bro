// What a library row leads with and names on its second line: one icon per
// family, one short word per language or diff format.

const PLAIN = ['file-text', 'language.plaintext']

const MAP = {
  claude: ['message', 'rowKind.claude'],
  url: ['link', 'language.url'],
  mermaid: ['diagram', 'rowKind.diagram'],
  sql: ['database', 'language.sql'],
  json: ['braces', 'language.json'],
  yaml: ['braces', 'rowKind.yaml'],
  xml: ['braces', 'language.xml'],
  toml: ['braces', 'rowKind.toml'],
  ini: ['braces', 'rowKind.ini'],
  csv: ['table', 'rowKind.csv'],
  excel: ['table', 'rowKind.spreadsheet'],
  html: ['code', 'language.html'],
  css: ['code', 'language.css'],
  typescript: ['code', 'language.typescript'],
  javascript: ['code', 'language.javascript'],
  python: ['code', 'language.python'],
  go: ['code', 'language.go'],
  rust: ['code', 'language.rust'],
  java: ['code', 'language.java'],
  cpp: ['code', 'rowKind.cpp'],
  csharp: ['code', 'rowKind.csharp'],
  php: ['code', 'language.php'],
  ruby: ['code', 'rowKind.ruby'],
  shell: ['terminal', 'rowKind.shell'],
  curl: ['terminal', 'language.curl'],
  dockerfile: ['terminal', 'language.dockerfile'],
  markdown: ['file-text', 'language.markdown'],
  jira: ['list', 'rowKind.jira'],
  plaintext: PLAIN
}

/**
 * @param {string|null|undefined} id resolved language or diff-format id
 * @returns {{ icon: string, labelKey: string }}
 */
export function rowKind(id) {
  const key = String(id ?? '')
    .trim()
    .toLowerCase()
  const [icon, labelKey] = Object.hasOwn(MAP, key) ? MAP[key] : PLAIN
  return { icon, labelKey }
}
