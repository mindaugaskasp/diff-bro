const NAME_MAX = 64
const FALLBACK_NAME = 'Diff Bro'

// A host name is shown without its domain; a name with spaces is one someone typed.
export function shownComputerName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.trim() : ''
  const [first = ''] = text.split('.')
  const short = /\s/.test(text) ? text : first
  const shown = Array.from(short).slice(0, NAME_MAX).join('')
  return shown === '' ? FALLBACK_NAME : shown
}
