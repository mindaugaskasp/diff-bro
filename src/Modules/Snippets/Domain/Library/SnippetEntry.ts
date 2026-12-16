import type { Version } from '../History/Version'

// Only content is sealed, so a row draws without the key; an older file may lack any field.
export interface SnippetEntry {
  id?: string
  aadSalt?: string
  // 2 when the box's binding holds the secret flag; absent for the older one.
  binding?: 2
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
