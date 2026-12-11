import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StageDirectoryGateway } from '../../../../src/Modules/Clipboard/Infrastructure/StageDirectoryGateway'
import { err } from '../../../../src/Shared/Kernel/err'

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-gateway-test-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('StageDirectoryGateway', () => {
  it('refuses no bytes and makes no directory for them', async () => {
    const gateway = new StageDirectoryGateway(() => root)
    await expect(gateway.stage('a.txt', new Uint8Array(0))).resolves.toEqual(err('empty'))
    expect(readdirSync(root)).toEqual([])
  })

  it('asks for the temp directory each time, so two gateways never share a stage', async () => {
    const first = await new StageDirectoryGateway(() => root).stage('a.txt', Buffer.from('one'))
    const second = await new StageDirectoryGateway(() => root).stage('a.txt', Buffer.from('two'))
    expect(readdirSync(root)).toHaveLength(2)
    expect(first.ok && readFileSync(first.value, 'utf8')).toBe('one')
    expect(second.ok && readFileSync(second.value, 'utf8')).toBe('two')
  })

  it('sweeps what another gateway staged, as a launch sweeps a crashed run', async () => {
    await new StageDirectoryGateway(() => root).stage('a.txt', Buffer.from('left behind'))
    await new StageDirectoryGateway(() => root).sweep()
    expect(readdirSync(root)).toEqual([])
  })
})
