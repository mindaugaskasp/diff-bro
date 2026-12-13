import { type StoreDefinition, defineStore } from 'pinia'
import type { Persistence } from '../../../Shared/Ports/Persistence'
import { isEditorFont } from '../Domain/Font/isEditorFont'

// Its own key in the store: the settings file was full when it came.
const KEY = 'editorFont'

interface FontState {
  // The face of the editor; none is its own default.
  family: string
}

interface FontActions {
  setFamily: (family: unknown) => void
}

export type FontStoreDefinition = StoreDefinition<
  'editorFont',
  FontState,
  Record<string, never>,
  FontActions
>

const familyOf = (held: unknown): string => (isEditorFont(held) ? held : '')

const storedFamily = (kept: unknown): unknown =>
  typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'family') : undefined

export function createEditorFontStore(persistence: Persistence): FontStoreDefinition {
  return defineStore('editorFont', {
    state: (): FontState => ({ family: familyOf(storedFamily(persistence.restore(KEY))) }),
    actions: {
      setFamily(family): void {
        this.family = familyOf(family)
        persistence.persist(KEY, { family: this.family })
      }
    }
  })
}

export type EditorFontStore = ReturnType<FontStoreDefinition>
