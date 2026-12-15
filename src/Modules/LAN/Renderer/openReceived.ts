import { receivedTag } from '../Domain/Offer/receivedTag'
import type { LanDesk } from './LanStore'

type Fields = Readonly<Record<string, unknown>>

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')

function fieldsOf(given: unknown): Fields {
  return typeof given === 'object' && given !== null ? { ...given } : {}
}

function tagsOf(given: unknown): string[] {
  return Array.isArray(given) ? given.map(String) : []
}

// What was received opens as an unsaved document, tagged with who sent it:
// a snippet as a draft, a comparison as it was sent.
export function openReceived(desk: LanDesk, entry: Fields, from: string): string | null {
  const tags = from === '' ? [] : [receivedTag(from)]
  const title = textOf(entry['name'])
  if (entry['kind'] !== 'snippet') {
    return desk.openComparison({
      snapshot: fieldsOf(entry['snapshot']),
      title,
      suggestedTags: tags
    })
  }
  const snippet = fieldsOf(entry['snippet'])
  const language = typeof snippet['language'] === 'string' ? snippet['language'] : 'auto'
  const draft = { name: title, content: textOf(snippet['content']), language }
  return desk.openSnippetDraft({ ...draft, tags: [...tagsOf(snippet['tags']), ...tags] }, title)
}
