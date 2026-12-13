// What is scrubbed from a log line on its way in, not on read: the log
// folder can be a synced one, so nothing sensitive may reach the file.
const DOC_EXT = [
  'xlsx',
  'json',
  'jsonc',
  'json5',
  'xml',
  'xsd',
  'xsl',
  'svg',
  'plist',
  'yaml',
  'yml',
  'csv',
  'tsv',
  'md',
  'markdown',
  'mdx',
  'mmd',
  'mermaid',
  'diffbrokey',
  'diffbro',
  'txt',
  'text'
]
  .toSorted((a, b) => b.length - a.length)
  .join('|')

const SEP = String.raw`[\\/]`
const ROOT = String.raw`(?:~|[A-Za-z]:)?${SEP}`
// A space is only part of the segment when more path follows, so the sentence
// before a path is not swallowed.
const SEG = String.raw`(?:[^\s\\/"'<>|*?:;,()[\]{}]|[ ](?=\S))+`

const ROOTED_DOC_PATH = new RegExp(`${ROOT}(?:${SEG}${SEP})*${SEG}\\.(?:${DOC_EXT})\\b`, 'gi')
const BARE_DOC_FILE = new RegExp(String.raw`(?<![\w\\/.~-])[\w.-]+\.(?:${DOC_EXT})\b`, 'gi')

const rootOf = (folder: string): string => {
  if (folder.startsWith('~')) return '~'
  return /^[A-Za-z]:/.test(folder) ? folder.slice(0, 2) : ''
}

// A document's path, down to its kind: the folders and the name go.
function collapseDocPath(full: string): string {
  const cut = Math.max(full.lastIndexOf('/'), full.lastIndexOf('\\'))
  const fileName = full.slice(cut + 1)
  const ext = fileName.slice(fileName.lastIndexOf('.') + 1)
  if (cut === -1) return `<file>.${ext}`
  const folder = full.slice(0, cut)
  const separator = full.charAt(cut)
  return folder
    ? `${rootOf(folder)}${separator}…${separator}<file>.${ext}`
    : `${separator}<file>.${ext}`
}

const lengthTag =
  (kind: string) =>
  (found: string): string =>
    `<${kind}:${String(found.length)}>`

// Paths collapse before the account rules, so a document under another
// person's home loses its whole path, not just the account's name.
export const REDACTION_RULES: readonly ((text: string) => string)[] = [
  (text: string): string =>
    text.replaceAll(/\b(https?):\/\/([^\s/"'<>]+)[^\s"'<>]*/gi, '$1://$2/<path>'),
  (text: string): string => text.replaceAll(ROOTED_DOC_PATH, collapseDocPath),
  (text: string): string => text.replaceAll(BARE_DOC_FILE, collapseDocPath),
  (text: string): string => text.replaceAll(/(\/(?:Users|home)\/)[^/\\\s]+/g, '$1<user>'),
  (text: string): string => text.replaceAll(/([A-Za-z]:\\Users\\)[^\\/\s]+/gi, '$1<user>'),
  (text: string): string =>
    text.replaceAll(/\\\\[^\\/\s]+\\[^\\/\s]+/g, String.raw`\\<host>\<share>`),
  (text: string): string => text.replaceAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<email>'),
  (text: string): string => text.replaceAll(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<ip>'),
  (text: string): string => text.replaceAll(/\b[0-9a-f]{32,}\b/gi, lengthTag('hex')),
  (text: string): string =>
    text.replaceAll(
      /(?<![\w+=-])(?=[A-Za-z0-9+_=-]*\d)(?=[A-Za-z0-9+_=-]*[A-Z])[A-Za-z0-9+_=-]{40,}(?![\w+=-])/g,
      lengthTag('b64')
    )
]
