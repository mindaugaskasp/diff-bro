const PLAIN = ['file-text', 'language.plaintext'] as const

const KINDS: ReadonlyMap<string, readonly [string, string]> = new Map(
  Object.entries({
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
  })
)

// The icon and the word a library row leads with, by its language or the
// format of its diff.
export function rowKind(id: string | null | undefined): { icon: string; labelKey: string } {
  const key = (id ?? '').trim().toLowerCase()
  const [icon, labelKey] = KINDS.get(key) ?? PLAIN
  return { icon, labelKey }
}
