import { describe, expect, it } from 'vitest'
import { shimClient } from '../../../../src/App/RendererProcess/Cli/shimClient'
import { recordingApi } from '../recordingApi'

const STATUS = {
  isInstalled: true,
  target: '/usr/local/bin/diffbro',
  isOnPath: true,
  isStale: false
}

describe('shimClient', () => {
  it('asks main for the command line shim, installs and removes it', async () => {
    const api = recordingApi({
      shimStatus: async () => Promise.resolve({ ok: true, value: STATUS })
    })
    await expect(shimClient.shimStatus({})).resolves.toEqual({ ok: true, value: STATUS })
    await shimClient.installShim({})
    await shimClient.removeShim({})
    expect(api.calls.map((call) => call.channel)).toEqual([
      'shimStatus',
      'installShim',
      'removeShim'
    ])
  })
})
