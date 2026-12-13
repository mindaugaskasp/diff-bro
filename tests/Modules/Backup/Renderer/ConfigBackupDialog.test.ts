import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import type {
  ConfigBackupPorts,
  ConfigBackupStore,
  Written
} from '../../../../src/Modules/Backup/Renderer/ConfigBackupStore'
import ConfigBackupDialog from '../../../../src/Modules/Backup/Renderer/ConfigBackupDialog.vue'
import { createConfigBackupStore } from '../../../../src/Modules/Backup/Renderer/createConfigBackupStore'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'

interface Desk {
  readonly store: ConfigBackupStore
  readonly asked: string[]
  readonly notices: string[]
  readonly mounted: Mounted<PropsOf<typeof ConfigBackupDialog>>
  readonly finishBackup: () => void
}

type Archive = ConfigBackupPorts['archive']

function archiveOf(asked: string[], waiting: (() => void)[]): Archive {
  const written = (path: string): Promise<Written> =>
    new Promise((resolve) => {
      waiting.push(() => {
        resolve({ kind: 'written', path })
      })
    })
  return {
    backup: (_parts, passphrase): Promise<Written> => {
      asked.push(`backup ${passphrase}`)
      return written('/b.zip')
    },
    backupTo: (_parts, passphrase, target): Promise<Written> => {
      asked.push(`backupTo ${target} ${passphrase}`)
      return written(target)
    },
    restore: (passphrase): ReturnType<Archive['restore']> => {
      asked.push(`restore ${passphrase}`)
      return Promise.resolve({ kind: 'cancelled' })
    }
  }
}

function openDesk(mode: 'backup' | 'restore', pendingPath: string | null = null): Desk {
  const asked: string[] = []
  const notices: string[] = []
  const waiting: (() => void)[] = []
  const pinia = createPinia()
  const store = createConfigBackupStore({
    showNotice: (text): void => void notices.push(text),
    collect: () => Promise.resolve({}),
    apply: () => Promise.resolve(),
    archive: archiveOf(asked, waiting)
  })(pinia)
  store.open(mode)
  store.pendingPath = pendingPath
  const mounted = mountComponent(ConfigBackupDialog, { store }, { pinia })
  const finishBackup = (): void => {
    for (const finish of waiting.splice(0)) finish()
  }
  return { store, asked, notices, mounted, finishBackup }
}

const typePassphrase = (desk: Desk, typed: string): void => {
  const field = desk.mounted.find('input[type="password"]', HTMLInputElement)
  field.value = typed
  field.dispatchEvent(new Event('input'))
}

const submitForm = (desk: Desk): void => {
  desk.mounted.find('form').dispatchEvent(new Event('submit', { cancelable: true }))
}

describe('ConfigBackupDialog', () => {
  it('offers a backup, with its primary off until a passphrase is typed', async () => {
    const desk = openDesk('backup')
    expect(desk.mounted.find('.dialog-header h3').textContent).toBe('Back up configuration')
    expect(desk.mounted.root.querySelector('.dest')).toBeNull()
    expect(desk.mounted.find('button[type="submit"]', HTMLButtonElement).disabled).toBe(true)
    typePassphrase(desk, 'long enough')
    await desk.mounted.settle()
    expect(desk.mounted.find('button[type="submit"]', HTMLButtonElement).disabled).toBe(false)
    expect(desk.mounted.find('button[type="submit"]').textContent.trim()).toBe('Back up')
  })

  it('offers a restore under its own title and label', () => {
    const desk = openDesk('restore')
    expect(desk.mounted.find('.dialog-header h3').textContent).toBe('Restore configuration')
    expect(desk.mounted.find('button[type="submit"]').textContent.trim()).toBe('Restore')
  })

  it('names the destination the terminal handed over, and writes there', async () => {
    const desk = openDesk('backup', '/home/ana/conf.zip')
    expect(desk.mounted.find('.dest').textContent).toContain('/home/ana/conf.zip')
    typePassphrase(desk, 'long enough')
    submitForm(desk)
    await desk.mounted.settle()
    desk.finishBackup()
    await desk.mounted.settle()
    expect(desk.asked).toEqual(['backupTo /home/ana/conf.zip long enough'])
    expect(desk.store.mode).toBeNull()
  })

  it('asks nothing for an empty passphrase sent with Enter', async () => {
    const desk = openDesk('restore')
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.asked).toEqual([])
    expect(desk.store.mode).toBe('restore')
  })

  it('sends one backup while one is under way, and closes when it is written', async () => {
    const desk = openDesk('backup')
    typePassphrase(desk, 'long enough')
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.mounted.find('button[type="submit"]', HTMLButtonElement).disabled).toBe(true)
    submitForm(desk)
    desk.finishBackup()
    await desk.mounted.settle()
    expect(desk.asked).toEqual(['backup long enough'])
    expect(desk.store.mode).toBeNull()
  })

  it('stays open, passphrase kept, when the passphrase is refused', async () => {
    const desk = openDesk('backup')
    typePassphrase(desk, 'short')
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.notices).toEqual(['Passphrase must be at least 8 characters.'])
    expect(desk.store.mode).toBe('backup')
    expect(desk.mounted.find('input[type="password"]', HTMLInputElement).value).toBe('short')
    expect(desk.mounted.find('button[type="submit"]', HTMLButtonElement).disabled).toBe(false)
  })

  it('closes and forgets the passphrase on Cancel', async () => {
    const desk = openDesk('restore', '/x.zip')
    typePassphrase(desk, 'secret')
    desk.mounted.find('button.btn-ghost').click()
    await desk.mounted.settle()
    expect(desk.store.mode).toBeNull()
    expect(desk.store.pendingPath).toBeNull()
    expect(desk.mounted.find('input[type="password"]', HTMLInputElement).value).toBe('')
  })
})
