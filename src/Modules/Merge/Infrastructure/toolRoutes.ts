import { type Route, route } from '../../../Shared/Ipc/route'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { gitToolStatusChannel } from '../Contract/GitToolStatusChannel'
import { registerGitToolChannel } from '../Contract/RegisterGitToolChannel'
import { unregisterGitToolChannel } from '../Contract/UnregisterGitToolChannel'
import type { MergePorts } from './MergePorts'
import type { MergeServices } from './MergeServices'

// Two scripts and five `git config --global` settings put something outside
// the app, so registering asks first: a compromised window must not be able
// to install persistence silently.
export function toolRoutes({ tool }: MergeServices, ports: MergePorts): Route[] {
  return [
    route(gitToolStatusChannel, async () => ok(await tool.status())),
    route(registerGitToolChannel, async () =>
      (await ports.isRegisterConfirmed()) ? tool.register() : err('cancelled')
    ),
    route(unregisterGitToolChannel, () => tool.unregister())
  ]
}
