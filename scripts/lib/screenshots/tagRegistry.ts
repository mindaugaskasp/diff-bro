const TAG_PALETTE: readonly string[] = [
  '#e9687e',
  '#c18f00',
  '#18b46d',
  '#00a7d8',
  '#a87eeb',
  '#ea6c5a',
  '#aa9a00',
  '#00b292',
  '#299ff4',
  '#c075d7',
  '#e57431',
  '#8ca507',
  '#00afab',
  '#6594fa',
  '#d46ebd',
  '#d68200',
  '#62ae45',
  '#00abc0',
  '#8a89f7',
  '#e1699f'
]
const TAG_NAME_LIMIT = 40
const TAGS_PER_ENTRY = 20

interface TagStyle {
  color: string
  rank: number
}

export interface TagRegistry {
  readonly registerTags: (names: readonly string[]) => string[]
  readonly tagStyles: () => Record<string, TagStyle>
}

// Mirrors the snippet store's tag bookkeeping, so the seeded library reads as one the app wrote.
export function tagRegistry(): TagRegistry {
  const styles = new Map<string, TagStyle>()
  let rank = 0
  const touch = (name: string): void => {
    rank += 1
    const style = styles.get(name)
    if (style) {
      style.rank = rank
      return
    }
    styles.set(name, { color: TAG_PALETTE[styles.size % TAG_PALETTE.length] ?? '', rank })
  }
  const registerTags = (names: readonly string[]): string[] => {
    const picked: string[] = []
    for (const raw of names) {
      const name = raw.trim().toLowerCase().slice(0, TAG_NAME_LIMIT)
      if (!name || picked.includes(name) || picked.length >= TAGS_PER_ENTRY) continue
      touch(name)
      picked.push(name)
    }
    return picked
  }
  return { registerTags, tagStyles: () => Object.fromEntries(styles) }
}
