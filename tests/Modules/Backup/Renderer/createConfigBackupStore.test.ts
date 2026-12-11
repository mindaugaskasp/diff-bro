import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createConfigBackupStore } from '../../../../src/Modules/Backup/renderer'

interface Desk {
  readonly store: ReturnType<ReturnType<typeof createConfigBackupStore>>
  readonly calls: string[]
  readonly notices: string[]
}

function deskWith(): Desk {
  const calls: string[] = []
  const notices: string[] = []
  const useStore = createConfigBackupStore({
    showNotice: (text): void => {
      notices.push(text)
    },
    collect: () => Promise.resolve({}),
    apply: () => Promise.resolve(),
    archive: {
      backup: (_parts, passphrase) => {
        calls.push(`backup ${passphrase}`)
        return Promise.resolve({ kind: 'cancelled' })
      },
      backupTo: (_parts, passphrase, target) => {
        calls.push(`backupTo ${target} ${passphrase}`)
        return Promise.resolve({ kind: 'failed' })
      },
      restore: (passphrase) => {
        calls.push(`restore ${passphrase}`)
        return Promise.resolve({ kind: 'cancelled' })
      }
    }
  })
  return { store: useStore(), calls, notices }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('submitting the configuration backup dialog', () => {
  it('keeps the dialog open and asks nothing of main for a backup passphrase under eight characters', async () => {
    const desk = deskWith()
    desk.store.open('backup')
    await expect(desk.store.submit('1234567')).resolves.toBe('kept-open')
    expect(desk.calls).toEqual([])
    expect(desk.notices).toEqual(['Passphrase must be at least 8 characters.'])
  })

  it('takes a restore passphrase of any length: the file was made with it', async () => {
    const desk = deskWith()
    desk.store.open('restore')
    await expect(desk.store.submit('1')).resolves.toBe('done')
    expect(desk.calls).toEqual(['restore 1'])
    expect(desk.notices).toEqual([])
  })

  it('backs up through the save dialog, or to the destination the terminal handed over', async () => {
    const desk = deskWith()
    desk.store.open('backup')
    await expect(desk.store.submit('12345678')).resolves.toBe('done')
    desk.store.pendingPath = '/tmp/out.zip'
    await expect(desk.store.submit('12345678')).resolves.toBe('done')
    expect(desk.calls).toEqual(['backup 12345678', 'backupTo /tmp/out.zip 12345678'])
  })
})
