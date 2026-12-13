// The one file that knows where the main process's small shell helpers live:
// the link fences, the issue address, the log's redaction and format, the tray,
// the bundle version, the demo pair, the start steps, the window-state saver,
// the export target, the launch guard, the menu sections and the dev URL. The
// suites beside it are frozen through the conversion; only these bindings move.
import { win32 } from 'node:path'
import { vi } from 'vitest'
import * as legacyBundle from '../../../src/main/bundleVersion.js'
import * as legacyDemo from '../../../src/main/demoContent.js'
import * as legacyExport from '../../../src/main/exportTarget.js'
import * as legacyIssue from '../../../src/main/issueUrl.js'
import * as legacyLaunch from '../../../src/main/launchGuard.js'
import * as legacyLinks from '../../../src/main/linkPolicy.js'
import * as legacyLogFormat from '../../../src/main/logFormat.js'
import * as legacyRedact from '../../../src/main/logRedact.js'
import * as legacyMenus from '../../../src/main/menuSections.js'
import * as legacySteps from '../../../src/main/startSteps.js'
import * as legacyTray from '../../../src/main/trayCore.js'
import * as legacySaver from '../../../src/main/windowStateSaver.js'

// ── the links main hands to the OS ───────────────────────────────────────────

export function isClaudeUrl(raw: unknown): boolean {
  return legacyLinks.isClaudeUrl(raw)
}

export function isSafeExternalUrl(raw: unknown): boolean {
  return legacyLinks.isSafeExternalUrl(raw)
}

// The key hand-off's opt-in: its draft is addressed by the user.
export function isSafeMailtoUrl(raw: unknown, isUnaddressedAllowed: unknown = false): boolean {
  return legacyLinks.isSafeMailtoUrl(raw, {
    allowEmptyAddressee: isUnaddressedAllowed as boolean
  })
}

// ── the Report an Issue address ──────────────────────────────────────────────

export interface IssueRequest {
  readonly title?: unknown
  readonly appVersion?: string
  readonly platform?: string
  readonly homeDir?: string
}

// The fixed issue form, legacy ISSUE_BASE.
export const ISSUE_FORM: string = legacyIssue.ISSUE_BASE
export const MAX_URL: number = legacyIssue.MAX_URL

export function buildIssueUrl(request?: IssueRequest): string {
  return legacyIssue.buildIssueUrl(request)
}

// ── the log ──────────────────────────────────────────────────────────────────

export function redactHome(text: string, homeDir: string | undefined): string {
  return legacyRedact.redactHome(text, homeDir) as string
}

export function redactSensitive(text: unknown, options?: { readonly homeDir?: string }): string {
  return legacyRedact.redactSensitive(text, options)
}

export interface LogRecord {
  readonly source?: string
  readonly level?: string
  readonly message?: string
  readonly context?: string
  readonly appVersion?: string
  readonly platform?: string
  readonly stack?: string
}

export function formatLogEntry(record?: LogRecord, now?: Date): string {
  return legacyLogFormat.formatLogEntry(record, now)
}

export function dailyLogName(date?: Date): string {
  return legacyLogFormat.dailyLogName(date)
}

export function isLogFileName(name: unknown): boolean {
  return legacyLogFormat.isLogFileName(name)
}

export function capLog(
  existing: string | null | undefined,
  entry: string,
  maxBytes: number
): string {
  return legacyLogFormat.capLog(existing, entry, maxBytes) as string
}

export function staleLogFiles(names: readonly string[], keepDays?: number): string[] {
  return legacyLogFormat.staleLogFiles(names, keepDays) as string[]
}

// ── the tray ─────────────────────────────────────────────────────────────────

export interface CloseRequest {
  readonly platform: string
  readonly isCloseToTray?: boolean
  readonly isQuitting: boolean
}

export interface TrayRow {
  readonly id: string
  readonly labelKey: string | null
}

// Electron's own shape, under Electron's own names.
export interface LoginItem {
  readonly ['openAtLogin']: boolean
  readonly args: readonly string[]
}

export function hasTray(platform: string): boolean {
  return legacyTray.hasTray(platform)
}

export function shouldHideOnClose(request: CloseRequest): boolean {
  return legacyTray.shouldHideOnClose({
    platform: request.platform,
    closeToTray: request.isCloseToTray as unknown as boolean,
    quitting: request.isQuitting
  })
}

// Legacy startsHidden.
export function isHiddenLaunch(argv: readonly string[] | null | undefined): boolean {
  return legacyTray.startsHidden(argv as unknown as string[])
}

export function trayMenuRows(): TrayRow[] {
  return legacyTray.trayMenuRows()
}

export function loginItemSettings(openAtLogin: unknown): LoginItem {
  return legacyTray.loginItemSettings(openAtLogin as boolean)
}

// ── the bundle version ───────────────────────────────────────────────────────

export const MAX_PLIST_BYTES: number = legacyBundle.MAX_PLIST_BYTES

// Legacy infoPlistPath.
export function bundlePlistPath(execPath: string): string {
  return legacyBundle.infoPlistPath(execPath)
}

const windowsPath = (): object => ({ ...win32, default: win32 })

// The same path worked out on a Windows build host, whose `path` is win32's.
export async function bundlePlistPathOnWindows(execPath: string): Promise<string> {
  vi.resetModules()
  vi.doMock('path', windowsPath)
  vi.doMock('node:path', windowsPath)
  try {
    const loaded = await import('../../../src/main/bundleVersion.js')
    return loaded.infoPlistPath(execPath)
  } finally {
    vi.doUnmock('path')
    vi.doUnmock('node:path')
    vi.resetModules()
  }
}

export function bundleVersionOf(xml: string): string | null {
  return legacyBundle.bundleVersionOf(xml)
}

export async function readBundleVersion(plistPath: string): Promise<string | null> {
  return Promise.resolve(legacyBundle.readBundleVersion(plistPath))
}

export interface UpdateCheckRequest {
  readonly running: string
  readonly diskVersion: () => string | null
}

export function createUpdateCheck(request: UpdateCheckRequest): () => string | null {
  return legacyBundle.createUpdateCheck({
    running: request.running,
    read: request.diskVersion
  })
}

// ── the demo pair, the start steps and the window state ──────────────────────

export interface DemoPayload {
  name: string
  path: string | null
  content: string
}

export function demoPayloads(): DemoPayload[] {
  return legacyDemo.demoPayloads()
}

export type StartStep = readonly [string, () => unknown]

export function runSteps(
  steps: readonly StartStep[],
  onError: (name: string, failure: unknown) => void
): void {
  legacySteps.runSteps(steps, onError)
}

export interface SaverRequest {
  readonly snapshot: () => unknown
  readonly write: (state: unknown) => void
  readonly isGone: () => boolean
  readonly delayMs?: number
}

export interface StateSaver {
  soon: () => void
  now: () => void
}

export function createStateSaver(request: SaverRequest): StateSaver {
  return legacySaver.createStateSaver(request)
}

// ── the export dialog's suggestion and the launch guard ──────────────────────

interface ExportFilter {
  readonly name: string
  readonly extensions: readonly string[]
}

export interface ExportSuggestion {
  readonly defaultPath: string
  readonly filters: readonly ExportFilter[]
  readonly titleKey: string
}

export function exportTarget(format: unknown, name: unknown): ExportSuggestion | null {
  return legacyExport.exportTarget(format, name)
}

export function isDebugLaunch(hasSwitch: (name: string) => boolean): boolean {
  return legacyLaunch.isDebugLaunch(hasSwitch)
}

// ── the menu sections ────────────────────────────────────────────────────────

// Electron's template row, under Electron's own names.
export interface MenuRow {
  readonly label?: string
  readonly role?: string
  readonly type?: string
  readonly accelerator?: string
  readonly ['enabled']?: boolean
  readonly click?: () => void
  readonly submenu?: readonly MenuRow[]
}

type Send = (action: string) => void

export interface HelpRequest {
  readonly send: Send
  readonly version: string
  readonly onReportIssue: () => void
}

export function editMenu(send: Send, isMac: boolean): MenuRow {
  return legacyMenus.editMenu(send, isMac)
}

export function securityMenu(send: Send): MenuRow {
  return legacyMenus.securityMenu(send)
}

export function toolsMenu(send: Send): MenuRow {
  return legacyMenus.toolsMenu(send)
}

export function helpMenu(request: HelpRequest): MenuRow {
  return legacyMenus.helpMenu(request) as unknown as MenuRow
}

// ── the dev server's address ─────────────────────────────────────────────────

export const DEV_URL_VARIABLE = 'ELECTRON_RENDERER_URL'

export interface EnvModule {
  readonly devUrl: () => string | undefined
}

// Loads the module afresh with the variable set as given, or unset.
export async function loadEnv(url: string | undefined): Promise<EnvModule> {
  vi.resetModules()
  vi.stubEnv(DEV_URL_VARIABLE, url)
  const loaded = await import('../../../src/main/env.js')
  return { devUrl: (): string | undefined => loaded.DEV_URL }
}
