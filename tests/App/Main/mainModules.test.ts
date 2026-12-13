import { describe, expect, it, vi } from 'vitest'

interface Started {
  readonly asked: string[]
  lent: Readonly<Record<string, unknown>>
}

const started = vi.hoisted((): Started => ({ asked: [], lent: {} }))

const IPC = vi.hoisted(() => ({ handle: (): void => undefined }))
const ROUTE = vi.hoisted(() => ({ rendererReady: (): void => undefined }))
const TRANSLATE = vi.hoisted(
  () =>
    (key: string): string =>
      key
)

vi.mock('electron', () => ({ app: {}, clipboard: {}, dialog: {}, ipcMain: IPC }))
vi.mock('../../../src/Modules/Comparison/index', () => ({ hashBuffer: {}, hashFile: {} }))
vi.mock('../../../src/App/Main/appendLog', () => ({ appendLog: {} }))
vi.mock('../../../src/App/Main/claudeLent', () => ({ claudeLent: {} }))
vi.mock('../../../src/App/Main/cli', () => ({ CLI: { routes: [] } }))
vi.mock('../../../src/App/Main/cliRoute', () => ({ CLI_ROUTE: ROUTE }))
vi.mock('../../../src/App/Main/comparison', () => ({ COMPARISON: {} }))
vi.mock('../../../src/App/Main/imageExport', () => ({ IMAGE_EXPORT: {} }))
vi.mock('../../../src/App/Main/lanLent', () => ({ lanLent: {} }))
vi.mock('../../../src/App/Main/mailLent', () => ({ mailLent: {} }))
vi.mock('../../../src/App/Main/merge', () => ({ MERGE: {} }))
vi.mock('../../../src/App/Main/runnerLent', () => ({ runnerLent: {} }))
vi.mock('../../../src/App/Main/sharing', () => ({ SHARING: {} }))
vi.mock('../../../src/App/Main/snippets', () => ({ SNIPPETS: {} }))
vi.mock('../../../src/App/Main/t', () => ({ t: TRANSLATE }))
vi.mock('../../../src/App/Main/vault', () => ({ VAULT: {} }))
vi.mock('../../../src/App/Main/startModules', () => ({
  startModules: (lent: Readonly<Record<string, unknown>>): unknown => {
    started.lent = lent
    return {
      backup: {
        backupIfDue: (): void => {
          started.asked.push('backupIfDue')
        },
        zipArchive: (): unknown => {
          started.asked.push('zipArchive')
          return { ok: true, value: '/out' }
        }
      },
      lan: {
        start: (): void => {
          started.asked.push('lanStart')
        }
      }
    }
  }
}))

const { MAIN_MODULES } = await import('../../../src/App/Main/mainModules')
const { BACKUP_ARCHIVE } = await import('../../../src/App/Main/backupArchive')
const { BACKUP_OFFER } = await import('../../../src/App/Main/backupOffer')

describe('MAIN_MODULES', () => {
  it('opens no socket before the modules are registered', () => {
    MAIN_MODULES.startLan()
    expect(started.asked).toEqual([])
  })

  it("lends the modules main's IPC, translation and the terminal's readiness", () => {
    MAIN_MODULES.register()
    expect(started.lent['ipcMain']).toBe(IPC)
    expect(started.lent['translate']).toBe(TRANSLATE)
    expect(started.lent['cliReady']).toBe(ROUTE.rendererReady)
  })

  it('lends the started backup back to the archive and the offer, and starts LAN sharing when asked', () => {
    MAIN_MODULES.register()
    started.asked.length = 0
    BACKUP_ARCHIVE.archive.zipArchive('/out', 'blob')
    BACKUP_OFFER.offer()
    MAIN_MODULES.startLan()
    expect(started.asked).toEqual(['zipArchive', 'backupIfDue', 'lanStart'])
  })
})
