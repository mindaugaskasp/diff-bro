import { tagPath } from './tagPath'

const isRunOf = (parts: readonly string[], path: readonly string[]): boolean =>
  path.some((_part, start) => parts.every((part, step) => path[start + step] === part))

// The tags a row still has to say inside a section: those its header does not.
export function tagsOffSection(tags: readonly string[], section: string): string[] {
  const path = tagPath(section)
  return tags.filter((tag) => !isRunOf(tagPath(tag), path))
}
