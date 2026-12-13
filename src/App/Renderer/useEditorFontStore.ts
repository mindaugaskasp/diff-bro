import { type FontStoreDefinition, createEditorFontStore } from '../../Modules/Settings/renderer'
import { persistence } from './persistence'

export const useEditorFontStore: FontStoreDefinition = createEditorFontStore(persistence)
