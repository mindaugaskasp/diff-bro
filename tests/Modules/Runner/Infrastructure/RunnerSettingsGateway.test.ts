import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { settingsFrom } from '../../../../src/Modules/Runner/Domain/Setting/settingsFrom'
import { RunnerSettingsGateway } from '../../../../src/Modules/Runner/Infrastructure/RunnerSettingsGateway'

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-runner-gateways-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('RunnerSettingsGateway', () => {
  it('asks where its file is each time, so a moved profile is followed', () => {
    let file = join(root, 'first.json')
    const store = new RunnerSettingsGateway((): string => file)
    store.keep({ ...settingsFrom(null), isConfirmed: true })
    file = join(root, 'second.json')
    expect(store.settings().isConfirmed).toBe(false)
    writeFileSync(file, '{ not json')
    expect(store.settings()).toEqual(settingsFrom(null))
  })
})
