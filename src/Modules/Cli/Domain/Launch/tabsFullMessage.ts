import { fileNameOf } from '../../../../Shared/Kernel/fileNameOf'

// Past this the dialog is a wall of file names and the count says it better.
const MAX_NAMED = 5

function namesText(names: readonly string[]): string {
  const named = names.slice(0, MAX_NAMED)
  const more = names.length - named.length
  if (more > 0) return `${named.join(', ')} and ${String(more)} more`
  return [named.slice(0, -1).join(', '), named.at(-1)].filter(Boolean).join(' and ')
}

// The refusal shown when every comparison is in use. It names every file
// blocked so far, each once: a mergetool run arrives as launches back to back,
// and a git comparison is one name twice.
export function tabsFullMessage(files: unknown, max: number): string {
  const names = (Array.isArray(files) ? files : [])
    .map((path) => fileNameOf(String(path)))
    .filter((name) => name !== '')
  const unique = [...new Set(names)]
  const subject = unique.length > 0 ? namesText(unique) : 'those files'
  return `Can't open ${subject} — all ${String(max)} comparisons are in use. Close one and try again.`
}
