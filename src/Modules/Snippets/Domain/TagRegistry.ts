// What the library keeps of a tag: its colour, and a recency rank that rises
// each time the tag is used.
export interface TagMeta {
  color: string
  rank: number
}

export type TagRegistry = Record<string, TagMeta>
