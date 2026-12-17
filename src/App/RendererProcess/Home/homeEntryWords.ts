import type { HomeEntryTile } from './HomeTile'

// What Home's search reads of a row: the words it shows, in the reader's language.
export function homeEntryWords(tile: HomeEntryTile, translate: (key: string) => string): string[] {
  return [tile.name, translate(tile.kindKey), translate(tile.formatKey), ...tile.tags]
}
