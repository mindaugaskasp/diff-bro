import type { HashClient } from '../../../Modules/TextTools/renderer'

export const hashText: HashClient['hashText'] = (request) => window.api.hashText(request)
