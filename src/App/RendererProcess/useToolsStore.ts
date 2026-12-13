import { createToolsStore } from '../../Modules/TextTools/renderer'
import { persistence } from './persistence'

export const useToolsStore = createToolsStore(persistence)
