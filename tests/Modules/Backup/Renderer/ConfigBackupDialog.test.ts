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
    backupTo: (_parts, passphrase): Promise<Written> => {
      asked.push(`backupTo ${passphrase}`)
      return written('/home/ana/conf.zip')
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

const fields = (desk: Desk): HTMLInputElement[] =>
  desk.mounted
    .findAll('.passphrase-field input')
    .filter((field) => field instanceof HTMLInputElement)

const typeEach = (desk: Desk, first: string, second = first): void => {
  for (const [place, field] of fields(desk).entries()) {
    field.value = place === 0 ? first : second
    field.dispatchEvent(new Event('input'))
  }
}

const typePassphrase = (desk: Desk, typed: string): void => {
  typeEach(desk, typed)
}

const primary = (desk: Desk): HTMLButtonElement =>
  desk.mounted.find('button[type="submit"]', HTMLButtonElement)
const issue = (desk: Desk): string | undefined =>
  desk.mounted.root.querySelector('.issue')?.textContent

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
    expect(desk.asked).toEqual(['backupTo long enough'])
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

  it('stays open, passphrase kept, when the passphrase is too short', async () => {
    const desk = openDesk('backup')
    typePassphrase(desk, 'short')
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.asked).toEqual([])
    expect(issue(desk)).toBe('Passphrase must be at least 8 characters.')
    expect(desk.store.mode).toBe('backup')
    expect(fields(desk).map((field) => field.value)).toEqual(['short', 'short'])
    expect(primary(desk).disabled).toBe(true)
  })

  it('stays open when the store keeps it open', async () => {
    const desk = openDesk('restore')
    desk.store.submit = (): Promise<'kept-open'> => Promise.resolve('kept-open')
    typePassphrase(desk, 'anything')
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.store.mode).toBe('restore')
    expect(fields(desk).map((field) => field.value)).toEqual(['anything'])
  })

  it('asks for a new passphrase twice, and once for the passphrase of a backup', () => {
    const backup = openDesk('backup')
    expect(
      backup.mounted.findAll('.passphrase-field label').map((label) => label.textContent)
    ).toEqual(['Passphrase', 'Repeat passphrase'])
    expect(backup.mounted.find('.dialog-note').textContent).toContain(
      "Keep the passphrase safe — it's the only way to restore."
    )
    expect(document.activeElement).toBe(fields(backup)[0])
    backup.mounted.unmount()
    expect(fields(openDesk('restore'))).toHaveLength(1)
  })

  it('keeps Back up off until the repeat matches, saying so once it was typed in', async () => {
    const desk = openDesk('backup')
    typeEach(desk, 'long enough', '')
    await desk.mounted.settle()
    expect(primary(desk).disabled).toBe(true)
    expect(issue(desk)).toBeUndefined()
    typeEach(desk, 'long enough', 'long enouhg')
    await desk.mounted.settle()
    expect(primary(desk).disabled).toBe(true)
    expect(issue(desk)).toBe("Passphrases don't match")
    submitForm(desk)
    await desk.mounted.settle()
    expect(desk.asked).toEqual([])
    typeEach(desk, 'long enough')
    await desk.mounted.settle()
    expect(primary(desk).disabled).toBe(false)
    expect(issue(desk)).toBeUndefined()
  })

  it('shows both fields from the one eye', async () => {
    const desk = openDesk('backup')
    expect(desk.mounted.findAll('button.eye')).toHaveLength(1)
    desk.mounted.find('button.eye').click()
    await desk.mounted.settle()
    expect(fields(desk).map((field) => field.type)).toEqual(['text', 'text'])
  })

  it('closes and forgets the passphrase on Cancel', async () => {
    const desk = openDesk('restore', '/x.zip')
    typePassphrase(desk, 'secret')
    await desk.mounted.settle()
    desk.mounted.find('button.btn-ghost').click()
    await desk.mounted.settle()
    expect(desk.store.mode).toBeNull()
    expect(desk.store.pendingPath).toBeNull()
    expect(fields(desk).map((field) => field.value)).toEqual([''])
  })
})
