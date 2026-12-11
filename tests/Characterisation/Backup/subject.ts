// The one file that knows where the Backup module's main-process code lives.
// The suites beside it were frozen through the conversion; only these bindings moved.
import { join } from 'node:path'
import { startModules } from '../../../src/App/Main/startModules'
import * as legacyKdf from '../../../src/main/kdf.js'
import { RollingBackupService } from '../../../src/Modules/Backup/Application/RollingBackupService'
import { BACKUP_ENTRY as MODULE_ENTRY } from '../../../src/Modules/Backup/Domain/backupEntry'
import { backupName as moduleBackupName } from '../../../src/Modules/Backup/Domain/backupName'
import { backupPayload as moduleBackupPayload } from '../../../src/Modules/Backup/Domain/backupPayload'
import { backupTime as moduleBackupTime } from '../../../src/Modules/Backup/Domain/backupTime'
import { clampWindowHours as moduleClamp } from '../../../src/Modules/Backup/Domain/clampWindowHours'
import { CONFIG_FORMAT as MODULE_FORMAT } from '../../../src/Modules/Backup/Domain/configFormat'
import { isDue as moduleIsDue } from '../../../src/Modules/Backup/Domain/isDue'
import { KEEP_GENERATIONS as MODULE_GENERATIONS } from '../../../src/Modules/Backup/Domain/keepGenerations'
import { WINDOW_HOURS as MODULE_WINDOW } from '../../../src/Modules/Backup/Domain/windowHours'
import { BackupFolderGateway } from '../../../src/Modules/Backup/Infrastructure/BackupFolderGateway'
import { checkDestination as moduleCheck } from '../../../src/Modules/Backup/Infrastructure/checkDestination'
import { zipArchive } from '../../../src/Modules/Backup/Infrastructure/zipArchive'
import { idleLegacyMain } from '../../App/Main/idleLegacyMain'

type Handler = (event: unknown, request: unknown) => unknown
type Fields = Readonly<Record<string, unknown>>
type Modules = ReturnType<typeof startModules>

const world = {
  handlers: new Map<string, Handler>(),
  modules: null as Modules | null,
  appDirectory: ''
}

const fieldsOf = (answer: unknown): Fields =>
  typeof answer === 'object' && answer !== null ? (answer as Fields) : {}

// A folder on its own, as the service sees it; the store files are not its concern.
function serviceOver(directory: string): RollingBackupService {
  return new RollingBackupService({
    folder: new BackupFolderGateway(() => directory),
    stores: { storeOf: () => null, replace: (): void => undefined },
    settings: () => ({})
  })
}

// ── rolling backups: names, the window, the payload ──────────────────────────

export const WINDOW_HOURS: { min: number; max: number; fallback: number } = MODULE_WINDOW
export const KEEP_GENERATIONS: number = MODULE_GENERATIONS

export function backupName(moment: number): string {
  return moduleBackupName(moment)
}

export function backupTime(name: unknown): number | null {
  return typeof name === 'string' ? moduleBackupTime(name) : null
}

export function clampWindowHours(hours: unknown): number {
  return moduleClamp(hours)
}

export function isDue(lastMoment: number | null, windowHours: unknown, now: number): boolean {
  return moduleIsDue(lastMoment, windowHours, now)
}

export interface Payload {
  readonly format: string
  readonly at: number
  readonly vault: { readonly entries: readonly unknown[] }
  readonly snippets: { readonly tags: unknown; readonly entries: readonly unknown[] }
}

export function backupPayload(vault: unknown, snippets: unknown, moment: number): Payload {
  return moduleBackupPayload(vault, snippets, moment)
}

// ── rolling backups on disk ──────────────────────────────────────────────────

export interface Listed {
  readonly name: string
  readonly at: number
  readonly bytes: number
}

export type Written =
  { readonly kind: 'written'; readonly name: string } | { readonly kind: 'failed' }

export type ReadBack =
  | { readonly kind: 'read'; readonly vault: unknown; readonly snippets: unknown }
  | { readonly kind: 'refused'; readonly code: string }

export function backupsIn(directory: string): Listed[] {
  return serviceOver(directory).backups()
}

export function takeBackup(
  directory: string,
  stores: { readonly vault: unknown; readonly snippets: unknown; readonly at: number }
): Written {
  const payload = moduleBackupPayload(stores.vault, stores.snippets, stores.at)
  const taken = serviceOver(directory).take(payload)
  return taken.kind === 'written' ? taken : { kind: 'failed' }
}

export function openBackup(directory: string, name: unknown): ReadBack {
  const opened = serviceOver(directory).open(typeof name === 'string' ? name : '')
  return opened.ok
    ? { kind: 'read', vault: opened.value.vault, snippets: opened.value.snippets }
    : { kind: 'refused', code: opened.error }
}

export function rotate(directory: string, keep?: number): number {
  return serviceOver(directory).rotate(keep)
}

export function pruneOlderThan(
  directory: string,
  days: unknown,
  now: number
): { removed: number; freed: number } {
  return serviceOver(directory).pruneOlderThan(typeof days === 'number' ? days : Number.NaN, now)
}

// ── the app around them: a data directory, its settings, the channels ────────

// Starts the module over a data directory holding vault.json and snippets.json.
export function launchApp(appDirectory: string, settings: Record<string, unknown> = {}): void {
  world.modules = startModules({
    ...idleLegacyMain(),
    kdf: legacyKdf,
    ipcMain: {
      handle: (name, listener): void => {
        world.handlers.set(name, listener)
      }
    },
    storage: {
      ['getDataDir']: () => appDirectory,
      ['dataFile']: (fileName) => join(appDirectory, fileName),
      ['readSettings']: () => settings
    }
  })
  world.appDirectory = appDirectory
}

function runningApp(): Modules {
  if (!world.modules) launchApp('')
  if (!world.modules) throw new Error('the app was not launched')
  return world.modules
}

export function backupDirectory(): string {
  return join(world.appDirectory, 'backups')
}

export type Taken =
  | { readonly kind: 'written'; readonly name: string }
  | { readonly kind: 'skipped'; readonly why: string }
  | { readonly kind: 'failed' }

// What a save offers: a backup, if the window has elapsed.
export function backupIfDue(now: number): Taken {
  return runningApp().backup.backupIfDue(now)
}

// A request main refuses for its shape is thrown; the suites read that as a code.
async function invoke(name: string, request: unknown): Promise<Fields> {
  const handler = world.handlers.get(name)
  if (!handler) throw new Error(`no handler for ${name}`)
  try {
    return fieldsOf(await handler({}, request))
  } catch {
    return { ok: false, error: 'bad-request' }
  }
}

export async function listedBackups(): Promise<Listed[]> {
  return (await invoke('backup:list', {}))['value'] as Listed[]
}

export type Pruned =
  | { readonly kind: 'pruned'; readonly removed: number; readonly freed: number }
  | { readonly kind: 'refused'; readonly code: string }

export async function pruneBackups(days: unknown): Promise<Pruned> {
  const answer = await invoke('backup:prune', { days })
  const pruned = fieldsOf(answer['value'])
  return answer['ok'] === true
    ? { kind: 'pruned', removed: Number(pruned['removed']), freed: Number(pruned['freed']) }
    : { kind: 'refused', code: String(answer['error']) }
}

export type Restored =
  | { readonly kind: 'restored'; readonly diffs: number; readonly snippets: number }
  | { readonly kind: 'refused'; readonly code: string }

export async function restoreBackup(name: unknown): Promise<Restored> {
  const answer = await invoke('backup:restore', { name })
  const restored = fieldsOf(answer['value'])
  return answer['ok'] === true
    ? { kind: 'restored', diffs: Number(restored['diffs']), snippets: Number(restored['snippets']) }
    : { kind: 'refused', code: String(answer['error']) }
}

// ── the configuration archive ────────────────────────────────────────────────

export const CONFIG_FORMAT: string = MODULE_FORMAT
export const BACKUP_ENTRY: string = MODULE_ENTRY

export type Opened =
  | { readonly kind: 'opened'; readonly bundle: unknown }
  | { readonly kind: 'refused'; readonly code: string }

export async function sealConfig(bundle: unknown, passphrase: string): Promise<string> {
  return runningApp().backup.sealConfig(bundle, passphrase)
}

export async function openConfig(blob: unknown, passphrase: string): Promise<Opened> {
  const opened = await runningApp().backup.openConfig(String(blob), passphrase)
  return opened.ok
    ? { kind: 'opened', bundle: opened.value }
    : { kind: 'refused', code: opened.error }
}

// Why a destination cannot be written, in words for a terminal; null when it can.
export function checkDestination(target: unknown, appDirectory: string): string | null {
  return moduleCheck(typeof target === 'string' ? target : '', appDirectory)
}

export type Zipped =
  | { readonly kind: 'written'; readonly path: string }
  | { readonly kind: 'refused'; readonly reason: string }

export function zipBackup(target: string, sealed: string, appDirectory: string): Zipped {
  const zipped = zipArchive({ target, sealed, appDirectory })
  return zipped.ok
    ? { kind: 'written', path: zipped.value }
    : { kind: 'refused', reason: zipped.error }
}

// An archive is base64 of a JSON envelope; the suites take one apart to tamper with it.
export function envelopeOf(blob: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(blob, 'base64').toString('utf8')) as Record<string, unknown>
}

export function blobOf(envelope: unknown): string {
  return Buffer.from(JSON.stringify(envelope)).toString('base64')
}
