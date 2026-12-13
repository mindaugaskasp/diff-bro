import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SettingsFileGateway } from '../../../../../src/Modules/LAN/Infrastructure/Storage/SettingsFileGateway'

let root = ''
const files = new SettingsFileGateway(() => join(root, 'lan.json'))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-lan-settings-file-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('SettingsFileGateway', () => {
  it('reads the defaults under this computer’s name from a missing or corrupt file', () => {
    expect(files.settings('Mac.local')).toMatchObject({ isEnabled: true, name: 'Mac' })
    writeFileSync(join(root, 'lan.json'), '[1')
    expect(files.settings('Mac.local')).toMatchObject({ isEnabled: true, name: 'Mac' })
  })

  it('keeps the file under the names it has always had, and reads it back', () => {
    const changed = {
      ...files.settings('Mac'),
      isVisible: false,
      hasPopups: false,
      silencedUntil: 5
    }
    files.keep(changed)
    expect(JSON.parse(readFileSync(join(root, 'lan.json'), 'utf8'))).toEqual({
      enabled: true,
      visible: false,
      popups: false,
      silencedUntil: 5,
      name: 'Mac'
    })
    expect(files.settings('Other')).toEqual(changed)
  })
})
