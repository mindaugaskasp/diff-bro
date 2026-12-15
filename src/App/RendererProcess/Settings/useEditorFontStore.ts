import { type FontStoreDefinition, createEditorFontStore } from '../../../Modules/Settings/renderer'
import { persistence } from '../Persistence/persistence'

export const useEditorFontStore: FontStoreDefinition = createEditorFontStore(persistence)
