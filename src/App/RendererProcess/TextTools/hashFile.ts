import type { HashClient } from '../../../Modules/TextTools/renderer'

export const hashFile: HashClient['hashFile'] = (request) => window.api.hashFile(request)
