// The one file that knows where the Backup module's main-process code lives.
// The suites beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

type Handler = (event: unknown, ...given: unknown[]) => unknown
type Fields = Readonly<Record<string, unknown>>

const world = vi.hoisted(() => {
  const handlers = new Map<string, (event: unknown, ...given: unknown[]) => unknown>()
  const app = { dataDir: '', settings: {} as Record<string, unknown> }
  return { handlers, app }
})

vi.mock('electron', () => ({
  ipcMain: {
    handle: (name: string, handler: Handler): void => {
      world.handlers.set(name, handler)
    }
  }
}))

vi.mock('../../../src/main/appData', () => ({
  dataFile: (name: string): string => `${world.app.dataDir}/${name}`,
  ['getDataDir']: (): string => world.app.dataDir,
  ['readSettings']: (): Record<string, unknown> => world.app.settings
}))

const legacyAuto = await import('../../../src/main/autoBackup.js')
const legacyRoute = await import('../../../src/main/backupRoute.js')
const legacyZip = await import('../../../src/main/backupZip.js')
const legacyConfig = await import('../../../src/main/configBackup.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

const fieldsOf = (answer: unknown): Fields =>
  typeof answer === 'object' && answer !== null ? (answer as Fields) : {}

// ── rolling backups: names, the window, the payload ──────────────────────────

export const WINDOW_HOURS = {
  min: legacyAuto.MIN_WINDOW_HOURS as number,
  max: legacyAuto.MAX_WINDOW_HOURS as number,
  fallback: legacyAuto.DEFAULT_WINDOW_HOURS as number
}
export const KEEP_GENERATIONS: number = legacyAuto.KEEP_GENERATIONS

export function backupName(moment: number): string {
  return ask(legacyAuto.backupName, moment) as string
}

export function backupTime(name: unknown): number | null {
  return ask(legacyAuto.backupTime, name) as number | null
}

export function clampWindowHours(hours: unknown): number {
  return ask(legacyAuto.clampWindowHours, hours) as number
}

export function isDue(lastMoment: number | null, windowHours: unknown, now: number): boolean {
  return ask(legacyAuto.isDue, lastMoment, windowHours, now) as boolean
}

export interface Payload {
  readonly format: string
  readonly at: number
  readonly vault: { readonly entries: readonly unknown[] }
  readonly snippets: { readonly tags: unknown; readonly entries: readonly unknown[] }
}

export function backupPayload(vault: unknown, snippets: unknown, moment: number): Payload {
  return ask(legacyAuto.backupPayload, vault, snippets, moment) as Payload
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
  return ask(legacyAuto.listBackups, directory) as Listed[]
}

export function takeBackup(
  directory: string,
  stores: { readonly vault: unknown; readonly snippets: unknown; readonly at: number }
): Written {
  const answer = fieldsOf(ask(legacyAuto.writeBackup, { dir: directory, ...stores }))
  return answer['ok'] === true
    ? { kind: 'written', name: String(answer['name']) }
    : { kind: 'failed' }
}

export function openBackup(directory: string, name: unknown): ReadBack {
  const answer = fieldsOf(ask(legacyAuto.readBackup, directory, name))
  return answer['ok'] === true
    ? { kind: 'read', vault: answer['vault'], snippets: answer['snippets'] }
    : { kind: 'refused', code: String(answer['error']) }
}

export function rotate(directory: string, keep?: number): number {
  return ask(legacyAuto.rotate, directory, keep) as number
}

export function pruneOlderThan(
  directory: string,
  days: unknown,
  now: number
): { removed: number; freed: number } {
  return ask(legacyAuto.pruneOlderThan, directory, days, now) as { removed: number; freed: number }
}

// ── the app around them: a data directory, its settings, the channels ────────

// Starts the module over a data directory holding vault.json and snippets.json.
export function launchApp(appDirectory: string, settings: Record<string, unknown> = {}): void {
  world.app.dataDir = appDirectory
  world.app.settings = settings
  legacyRoute.registerBackupIpc()
}

export function backupDirectory(): string {
  return ask(legacyRoute.backupDir) as string
}

export type Taken =
  | { readonly kind: 'written'; readonly name: string }
  | { readonly kind: 'skipped'; readonly why: string }
  | { readonly kind: 'failed' }

// What a save offers: a backup, if the window has elapsed.
export function backupIfDue(now: number): Taken {
  const answer = fieldsOf(ask(legacyRoute.backupIfDue, now))
  if (typeof answer['skipped'] === 'string') return { kind: 'skipped', why: answer['skipped'] }
  return answer['ok'] === true
    ? { kind: 'written', name: String(answer['name']) }
    : { kind: 'failed' }
}

async function invoke(name: string, ...given: readonly unknown[]): Promise<Fields> {
  const handler = world.handlers.get(name)
  if (!handler) throw new Error(`no handler for ${name}`)
  return fieldsOf(await handler({}, ...given))
}

export async function listedBackups(): Promise<Listed[]> {
  const handler = world.handlers.get('backup:list')
  if (!handler) throw new Error('no handler for backup:list')
  return (await handler({})) as Listed[]
}

export type Pruned =
  | { readonly kind: 'pruned'; readonly removed: number; readonly freed: number }
  | { readonly kind: 'refused'; readonly code: string }

export async function pruneBackups(days: unknown): Promise<Pruned> {
  const answer = await invoke('backup:prune', days)
  return answer['ok'] === true
    ? { kind: 'pruned', removed: Number(answer['removed']), freed: Number(answer['freed']) }
    : { kind: 'refused', code: String(answer['error']) }
}

export type Restored =
  | { readonly kind: 'restored'; readonly diffs: number; readonly snippets: number }
  | { readonly kind: 'refused'; readonly code: string }

export async function restoreBackup(name: unknown): Promise<Restored> {
  const answer = await invoke('backup:restore', name)
  return answer['ok'] === true
    ? { kind: 'restored', diffs: Number(answer['diffs']), snippets: Number(answer['snippets']) }
    : { kind: 'refused', code: String(answer['error']) }
}

// ── the configuration archive ────────────────────────────────────────────────

export const CONFIG_FORMAT: string = legacyConfig.CONFIG_FORMAT
export const BACKUP_ENTRY: string = legacyZip.BACKUP_ENTRY

export type Opened =
  | { readonly kind: 'opened'; readonly bundle: unknown }
  | { readonly kind: 'refused'; readonly code: string }

export async function sealConfig(bundle: unknown, passphrase: string): Promise<string> {
  return (await ask(legacyConfig.sealConfig, bundle, passphrase)) as string
}

export async function openConfig(blob: unknown, passphrase: string): Promise<Opened> {
  const answer = fieldsOf(await ask(legacyConfig.openConfig, blob, passphrase))
  return answer['ok'] === true
    ? { kind: 'opened', bundle: answer['bundle'] }
    : { kind: 'refused', code: String(answer['error']) }
}

// Why a destination cannot be written, in words for a terminal; null when it can.
export function checkDestination(target: unknown, appDirectory: string): string | null {
  return ask(legacyZip.checkDestination, target, appDirectory) as string | null
}

export type Zipped =
  | { readonly kind: 'written'; readonly path: string }
  | { readonly kind: 'refused'; readonly reason: string }

export function zipBackup(target: string, sealed: string, appDirectory: string): Zipped {
  const answer = fieldsOf(ask(legacyZip.writeBackupZip, target, sealed, appDirectory))
  return answer['ok'] === true
    ? { kind: 'written', path: String(answer['path']) }
    : { kind: 'refused', reason: String(answer['error']) }
}

// An archive is base64 of a JSON envelope; the suites take one apart to tamper with it.
export function envelopeOf(blob: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(blob, 'base64').toString('utf8')) as Record<string, unknown>
}

export function blobOf(envelope: unknown): string {
  return Buffer.from(JSON.stringify(envelope)).toString('base64')
}
