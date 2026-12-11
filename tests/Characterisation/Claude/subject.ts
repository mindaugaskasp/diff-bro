// The one file that knows where the Claude connection's server lives. The
// suites beside it are frozen through the conversion; only these bindings move.
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as legacyFiles from '../../../src/main/claudeFiles.js'
import * as legacyInbox from '../../../src/main/inboxStore.js'
import * as legacyGrant from '../../../src/main/mcpGrant.js'
import * as legacyProtocol from '../../../src/main/mcpProtocol.js'
import * as legacyResources from '../../../src/main/mcpResources.js'
import * as legacyTools from '../../../src/main/mcpTools.js'
import { parseStore } from '../../../src/main/storeEntries.js'
import { vaultDecrypt, vaultEncrypt } from '../../../src/main/vaultCrypt.js'
import { diffAad, snippetAad } from '../../../src/shared-legacy/entryAad.js'
import { EXPLICIT_LANGUAGES } from '../../../src/shared-legacy/snippetLanguages.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── the grant ────────────────────────────────────────────────────────────────

export const SCOPES = legacyGrant.SCOPES as readonly string[]

// The languages a proposed snippet may name: the editor's own.
export const SNIPPET_LANGUAGES = EXPLICIT_LANGUAGES as readonly string[]

export interface Grant {
  readonly isEnabled: boolean
  readonly scopes: Readonly<Record<string, boolean>>
}

function grantOf(legacy: unknown): Grant {
  const fields = legacy as Fields
  return {
    isEnabled: fields['enabled'] === true,
    scopes: { ...(fields['scopes'] as Record<string, boolean>) }
  }
}

// The record as it is kept on disk. The grant is whatever a caller sends.
export function signedGrant(
  key: Buffer,
  grant: unknown,
  signedAt: number
): Record<string, unknown> {
  const { isEnabled, ...others } = grant as Fields
  return ask(legacyGrant.signGrant, key, { ...others, enabled: isEnabled }, signedAt) as Record<
    string,
    unknown
  >
}

export function verifiedGrant(key: Buffer, record: unknown): Grant {
  return grantOf(ask(legacyGrant.verifyGrant, key, record))
}

// ── a profile on disk ────────────────────────────────────────────────────────

export interface Profile {
  readonly directory: string
  // The vault key, or null while the app has not made one.
  key: Buffer | null
  // The two library files, as text.
  snippetsText: string | null
  vaultText: string | null
  readonly now: number
}

const pathsOf = (profile: Profile): { grant: string; activity: string; inbox: string } =>
  ask(legacyFiles.claudePaths, profile.directory) as {
    grant: string
    activity: string
    inbox: string
  }

export function openProfile(key: Buffer | null): Profile {
  return {
    directory: mkdtempSync(join(tmpdir(), 'diffbro-claude-')),
    key,
    snippetsText: null,
    vaultText: null,
    now: 10_000
  }
}

export function closeProfile(profile: Profile): void {
  rmSync(profile.directory, { force: true, recursive: true })
}

// Signs a grant under the profile's key and keeps it, as Settings does.
export function keepGrant(profile: Profile, grant: Grant): void {
  if (!profile.key) throw new Error('a grant is signed under the vault key')
  ask(
    legacyFiles.writeGrantRecord,
    pathsOf(profile).grant,
    signedGrant(profile.key, grant, profile.now)
  )
}

export function keepGrantRecord(profile: Profile, record: unknown): void {
  writeFileSync(
    pathsOf(profile).grant,
    typeof record === 'string' ? record : JSON.stringify(record)
  )
}

export function grantRecordOf(profile: Profile): Record<string, unknown> {
  return JSON.parse(readFileSync(pathsOf(profile).grant, 'utf8')) as Record<string, unknown>
}

// ── library entries, sealed as the app seals them ────────────────────────────

export function snippetEntry(key: Buffer, id: string, changes: Fields = {}): Fields {
  const entry = { id, aadSalt: `s-${id}`, createdAt: 1, name: `name ${id}`, tags: [], ...changes }
  const sealed = ask(vaultEncrypt, key, `body ${id}`, snippetAad(id, `s-${id}`, 1)) as Fields
  return { ...entry, ...sealed }
}

function sealedDiff(key: Buffer, entry: Fields, sides: Fields): Fields {
  const aad = diffAad(entry['id'], 1, entry['expiresAt'], entry['from'])
  return { ...entry, ...(ask(vaultEncrypt, key, JSON.stringify(sides), aad) as Fields) }
}

const diffOf = (id: string, changes: Fields): Fields => ({
  id,
  createdAt: 1,
  expiresAt: null,
  from: null,
  name: `diff ${id}`,
  tags: [],
  ...changes
})

// A comparison of two pasted texts.
export function diffEntry(key: Buffer, id: string, changes: Fields = {}): Fields {
  const pasted = { mode: 'paste', pasteLeft: 'a\nb\n', pasteRight: 'a\nc\n', pasteLeftName: 'l' }
  return sealedDiff(key, diffOf(id, changes), pasted)
}

// A comparison of two files.
export function fileDiffEntry(key: Buffer, id: string, files: Fields): Fields {
  return sealedDiff(key, diffOf(id, {}), files)
}

// ── a session, as a Claude client holds it ───────────────────────────────────

export interface Reply {
  readonly jsonrpc: string
  readonly id: unknown
  // JSON-RPC's own name for what a request came to.
  readonly ['result']?: Fields
  readonly error?: { readonly code: number; readonly message: string }
}

export interface Session {
  // One newline-delimited message; null when no reply is owed.
  readonly send: (message: unknown) => Promise<Reply | null>
}

function contextOf(profile: Profile): Fields {
  const paths = pathsOf(profile)
  const { key } = profile
  return {
    grant: key
      ? ask(legacyGrant.verifyGrant, key, ask(legacyFiles.readGrantRecord, paths.grant))
      : legacyGrant.GRANT_OFF,
    snippets: () => ask(parseStore, profile.snippetsText),
    vault: () => ask(parseStore, profile.vaultText),
    decrypt: (box: unknown, aad: string) => ask(vaultDecrypt, key, box, aad),
    propose: (kind: string, body: unknown) =>
      ask(legacyInbox.writeProposal, paths.inbox, key, { kind, body, now: profile.now }),
    now: profile.now
  }
}

// The server over a profile, composed as the MCP process composes it: the
// grant, the key and the library are read again on every request.
export function sessionOver(profile: Profile): Session {
  const paths = pathsOf(profile)
  const record = (tool: string, touched: unknown): void => {
    ask(legacyFiles.appendActivity, paths.activity, { at: profile.now, tool, ['item']: touched })
  }
  const context = (): Fields => contextOf(profile)
  const passOn = (tool: string, answer: unknown): Promise<unknown> => {
    const told = answer as Fields
    record(tool, told['touched'])
    return Promise.resolve(told['result'])
  }
  const session = ask(
    legacyProtocol.createMcpSession,
    {
      isEnabled: () => (context()['grant'] as Fields)['enabled'] === true,
      listTools: () => ask(legacyTools.toolList, context()['grant']),
      callTool: (name: string, args: unknown) =>
        passOn(name, ask(legacyTools.callTool, name, args, context())),
      listResources: () => ask(legacyResources.resourceList, context()),
      readResource: (uri: string) =>
        passOn('read_resource', ask(legacyResources.resourceRead, uri, context()))
    },
    { name: 'diffbro', version: '1.2.3' }
  ) as Record<string, (line: string) => Promise<Reply | null>>
  return {
    send: (message): Promise<Reply | null> => {
      const line = typeof message === 'string' ? message : JSON.stringify(message)
      return session['handleLine']?.(line) ?? Promise.resolve(null)
    }
  }
}

// ── what a session left behind ───────────────────────────────────────────────

export interface Activity {
  readonly tool: string
  // The name of what was read or proposed, when the call touched one thing.
  readonly touched: string | null
}

// Newest first.
export function activityOf(profile: Profile): Activity[] {
  const entries = ask(legacyFiles.readActivity, pathsOf(profile).activity) as Fields[]
  return entries.map((entry) => ({
    tool: String(entry['tool']),
    touched: typeof entry['item'] === 'string' ? entry['item'] : null
  }))
}

export function activityText(profile: Profile): string {
  try {
    return readFileSync(pathsOf(profile).activity, 'utf8')
  } catch {
    return ''
  }
}

export interface Proposal {
  readonly kind: string
  readonly body: Fields
}

// What waits in the inbox for the user, oldest first, opened under the vault key.
export function proposalsOf(profile: Profile): Proposal[] {
  const waiting = ask(
    legacyInbox.listProposals,
    pathsOf(profile).inbox,
    profile.key,
    profile.now
  ) as Proposal[]
  return waiting.map(({ kind, body }) => ({ kind, body }))
}

// The inbox as bytes on disk: one file per proposal.
export function inboxFiles(profile: Profile): string[] {
  const { inbox } = pathsOf(profile)
  try {
    return readdirSync(inbox).map((name) => readFileSync(join(inbox, name), 'utf8'))
  } catch {
    return []
  }
}
