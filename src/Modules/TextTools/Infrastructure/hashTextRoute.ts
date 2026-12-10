import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { z } from '../../../Shared/Kernel/z'
import type { DigestsSchema } from '../Contract/DigestsSchema'
import { hashTextChannel } from '../Contract/HashTextChannel'

export type HashText = (text: string) => z.input<typeof DigestsSchema>

export function hashTextRoute(hashText: HashText): Route {
  return route(hashTextChannel, ({ text }) => ok(hashText(text)))
}
