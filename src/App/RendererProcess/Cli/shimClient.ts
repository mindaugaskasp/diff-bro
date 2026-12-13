import type { ShimClient } from '../../../Modules/Cli/renderer'

export const shimClient: ShimClient = {
  shimStatus: (request) => window.api.shimStatus(request),
  installShim: (request) => window.api.installShim(request),
  removeShim: (request) => window.api.removeShim(request)
}
