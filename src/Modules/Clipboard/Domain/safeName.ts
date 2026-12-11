const MAX_NAME_LENGTH = 120
const FALLBACK_STEM = 'diffbro'
const FALLBACK_EXTENSION = 'txt'

// Only what a file system refuses. Letters and marks in any script are kept: an
// ASCII-only slug turned "файл.txt" into "diffbro.txt".
// oxlint-disable-next-line no-control-regex -- control characters are what this removes
const UNSAFE = /[\u0000-\u001f\u007f<>:"/\\|?*]+/g
// Windows refuses these whatever the extension, and a write to one succeeds
// while the clipboard gets a path to a device.
const RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
// An extension tells the OS what to do with a file, and the renderer supplies
// the name, so the set is closed: a staged .command is one double-click from running.
const SAFE_EXTENSION =
  /^(?:txt|md|json|yml|yaml|xml|csv|tsv|html|css|js|ts|jsx|tsx|py|rb|go|rs|java|kt|c|h|cpp|cs|php|sql|sh|toml|ini|conf|log|patch|diff|diffbro|mmd|svg|env|gitignore|properties|gradle|lock)$/i
const EDGES = /^[-.\s]+|[-.\s]+$/g

function safeExtension(text: string): string {
  const dot = text.lastIndexOf('.')
  const written = dot > 0 && dot < text.length - 1 ? text.slice(dot + 1) : ''
  return SAFE_EXTENSION.test(written) ? written : ''
}

// A flat, safe file name made out of a title. The title is the user's text, so
// it is never trusted as a name.
export function safeName(title: string): string {
  const text = title.trim().replaceAll(UNSAFE, '-')
  const extension = safeExtension(text)
  const named = extension === '' ? text : text.slice(0, text.lastIndexOf('.'))
  const stem = named.replaceAll(EDGES, '').slice(0, MAX_NAME_LENGTH)
  const suffix = extension === '' ? FALLBACK_EXTENSION : extension.toLowerCase()
  return `${stem === '' || RESERVED.test(stem) ? FALLBACK_STEM : stem}.${suffix}`
}
