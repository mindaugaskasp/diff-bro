import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { demoFilesChannel } from '../Contract/DemoFilesChannel'
import { demoPayloads } from '../Domain/demoPayloads'

export function onboardingRoutes(): Route[] {
  return [route(demoFilesChannel, () => ok(demoPayloads()))]
}
