import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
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

  it('holds what it has staged to a total, the oldest copies going first', async () => {
    const gateway = new StageDirectoryGateway(() => root, 10)
    const staged = [
      await gateway.stage('a.txt', Buffer.from('1234')),
      await gateway.stage('b.txt', Buffer.from('1234')),
      await gateway.stage('c.txt', Buffer.from('123456'))
    ]
    expect(staged.map((copy) => copy.ok && existsSync(copy.value))).toEqual([false, true, true])
  })

  it('still stages one copy larger than the total, alone', async () => {
    const gateway = new StageDirectoryGateway(() => root, 2)
    const first = await gateway.stage('a.txt', Buffer.from('1'))
    const large = await gateway.stage('b.txt', Buffer.from('123'))
    expect([first, large].map((copy) => copy.ok && existsSync(copy.value))).toEqual([false, true])
  })

  it('counts nothing a sweep removed against the next copy', async () => {
    const gateway = new StageDirectoryGateway(() => root, 10)
    await gateway.stage('a.txt', Buffer.from('12345678'))
    await gateway.sweep()
    const kept = await gateway.stage('b.txt', Buffer.from('12345678'))
    const next = await gateway.stage('c.txt', Buffer.from('12'))
    expect([kept, next].map((copy) => copy.ok && existsSync(copy.value))).toEqual([true, true])
  })
})
