import { vi } from 'vitest'
import { ok } from '../../../../src/Shared/Kernel/ok'

// What the sidebar's lists ask of main while they draw: Claude's inbox, empty.
export function libraryApi(): Pick<Window['api'], 'onInboxChanged' | 'inboxList'> {
  return {
    onInboxChanged: vi.fn(),
    inboxList: vi.fn(async () => Promise.resolve(ok([])))
  }
}
