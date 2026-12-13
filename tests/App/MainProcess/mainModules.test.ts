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
vi.mock('../../../src/App/MainProcess/appendLog', () => ({ appendLog: {} }))
vi.mock('../../../src/App/MainProcess/claudeLent', () => ({ claudeLent: {} }))
vi.mock('../../../src/App/MainProcess/cli', () => ({ CLI: { routes: [] } }))
vi.mock('../../../src/App/MainProcess/cliRoute', () => ({ CLI_ROUTE: ROUTE }))
vi.mock('../../../src/App/MainProcess/comparison', () => ({ COMPARISON: {} }))
vi.mock('../../../src/App/MainProcess/imageExport', () => ({ IMAGE_EXPORT: {} }))
vi.mock('../../../src/App/MainProcess/lanLent', () => ({ lanLent: {} }))
vi.mock('../../../src/App/MainProcess/mailLent', () => ({ mailLent: {} }))
vi.mock('../../../src/App/MainProcess/merge', () => ({ MERGE: {} }))
vi.mock('../../../src/App/MainProcess/runnerLent', () => ({ runnerLent: {} }))
vi.mock('../../../src/App/MainProcess/sharing', () => ({ SHARING: {} }))
vi.mock('../../../src/App/MainProcess/snippets', () => ({ SNIPPETS: {} }))
vi.mock('../../../src/App/MainProcess/t', () => ({ t: TRANSLATE }))
vi.mock('../../../src/App/MainProcess/vault', () => ({ VAULT: {} }))
vi.mock('../../../src/App/MainProcess/startModules', () => ({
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

const { MAIN_MODULES } = await import('../../../src/App/MainProcess/mainModules')
const { BACKUP_ARCHIVE } = await import('../../../src/App/MainProcess/backupArchive')
const { BACKUP_OFFER } = await import('../../../src/App/MainProcess/backupOffer')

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
