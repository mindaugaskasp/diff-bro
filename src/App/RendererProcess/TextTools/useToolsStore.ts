import { createToolsStore } from '../../../Modules/TextTools/renderer'
import { persistence } from '../Persistence/persistence'

export const useToolsStore = createToolsStore(persistence)
