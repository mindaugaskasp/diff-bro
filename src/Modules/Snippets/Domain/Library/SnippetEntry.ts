import type { Version } from '../History/Version'

// A snippet as the store file holds it, under the file's own names. Only its
// content is sealed; the rest is plain so a row can be drawn without the key.
// The box is bound to the id, the salt and when it was made, which never
// change. What a row reads is always there; what an older build or a hand on
// the file may have left out is not.
export interface SnippetEntry {
  id?: string
  aadSalt?: string
  name: string
  createdAt?: number
  // The last edit: plain, so touching it never seals again.
  updatedAt?: number
  // 'auto', or an explicit language.
  language?: string
  // What detection found in the content at the last save.
  detected?: string
  // The blanks of a claude prompt, for the fill-on-copy cue.
  vars?: string[]
  ['favorite']?: boolean
  order?: number
  // Display only: decides what is drawn, never what is kept.
  ['secret']: boolean
  // A row colour's name, absent when none was picked.
  color?: string
  tags: string[]
  iv?: string
  ['data']?: string
  // Superseded boxes under the same binding, oldest first.
  history: Version[]
}
