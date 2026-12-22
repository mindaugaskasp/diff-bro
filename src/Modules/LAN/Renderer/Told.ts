import type { LanClient } from '../Contract/LanClient'

export type Told<TMethod extends keyof LanClient> = Extract<
  Awaited<ReturnType<LanClient[TMethod]>>,
  { ok: true }
>['value']
