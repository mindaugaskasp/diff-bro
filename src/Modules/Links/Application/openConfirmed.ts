import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { LinkPorts } from './LinkPorts'

interface LinkRule {
  readonly isAllowed: (url: unknown) => boolean
  readonly messageKey: string
  readonly detail: (url: string) => string
}

// Checked here, in main, never trusted from the renderer; the person then
// confirms before the OS's browser is handed the URL. What is shown and what is
// opened is the one string the parser made of it, its host in punycode, so a
// look-alike host or a stray space cannot read as another link.
export async function openConfirmed(
  ...[ports, caller, url, rule]: [LinkPorts, unknown, unknown, LinkRule]
): Promise<Result<'opened' | 'canceled', 'not-allowed'>> {
  if (typeof url !== 'string' || !rule.isAllowed(url)) return err('not-allowed')
  const { href } = new URL(url)
  const isAccepted = await ports.isConfirmed(caller, {
    message: ports.translate(rule.messageKey),
    detail: rule.detail(href)
  })
  if (!isAccepted) return ok('canceled')
  await ports.openExternal(href)
  return ok('opened')
}
