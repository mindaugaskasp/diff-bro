// The one file that knows where the Claude connection's server lives. The
// suites beside it were frozen through the conversion; only these bindings moved.
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { claudeServerOf } from '../../../src/App/Main/claudeServerOf'
import type { Grant as ModuleGrant } from '../../../src/Modules/Claude/Domain/Grant'
import { SCOPES as MODULE_SCOPES } from '../../../src/Modules/Claude/Domain/scopes'
import { ClaudeFilesGateway } from '../../../src/Modules/Claude/Infrastructure/ClaudeFilesGateway'
import { claudePathsOf } from '../../../src/Modules/Claude/Infrastructure/claudePathsOf'
import { inboxDirectoryOf } from '../../../src/Modules/Claude/Infrastructure/inboxDirectoryOf'
import { signGrant } from '../../../src/Modules/Claude/Infrastructure/signGrant'
import { verifyGrant } from '../../../src/Modules/Claude/Infrastructure/verifyGrant'
import { diffBinding as diffAad } from '../../../src/Modules/Vault/Domain/diffBinding'
import { snippetBinding as snippetAad } from '../../../src/Modules/Vault/Domain/snippetBinding'
import { proposalInbox } from '../../../src/Modules/Vault/Infrastructure/proposalInbox'
import { sealText as vaultEncrypt } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { EXPLICIT_LANGUAGES } from '../../../src/Modules/Snippets/Domain/explicitLanguages'
import { isTagTooDeep } from '../../../src/Modules/Snippets/Domain/isTagTooDeep'
import { MAX_TAG_DEPTH } from '../../../src/Modules/Snippets/Domain/maxTagDepth'
import { diffLines, toUnifiedDiff } from '../../../src/shared-legacy/unifiedDiff.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── the grant ────────────────────────────────────────────────────────────────

export const SCOPES: readonly string[] = MODULE_SCOPES

// The languages a proposed snippet may name: the editor's own.
export const SNIPPET_LANGUAGES = EXPLICIT_LANGUAGES

export interface Grant {
  readonly isEnabled: boolean
  readonly scopes: Readonly<Record<string, boolean>>
}

// The record as it is kept on disk. The grant is whatever a caller sends.
export function signedGrant(
  key: Buffer,
  grant: unknown,
  signedAt: number
): Record<string, unknown> {
  return { ...signGrant(key, grant as ModuleGrant, signedAt) }
}

export function verifiedGrant(key: Buffer, record: unknown): Grant {
  const { isEnabled, scopes } = verifyGrant(key, record)
  return { isEnabled, scopes: { ...scopes } }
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

const pathsOf = (profile: Profile): { grant: string; activity: string; inbox: string } => ({
  ...claudePathsOf(profile.directory),
  inbox: inboxDirectoryOf(profile.directory)
})

const filesOf = (profile: Profile): ClaudeFilesGateway =>
  new ClaudeFilesGateway(() => claudePathsOf(profile.directory))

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
  filesOf(profile).keepGrantRecord(signedGrant(profile.key, grant, profile.now))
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

// The server over a profile, composed as the MCP process composes it: the
// grant, the key and the library are read again on every request.
export function sessionOver(profile: Profile): Session {
  const session = claudeServerOf({
    profile: () => profile.directory,
    key: () => profile.key,
    snippetsText: () => profile.snippetsText,
    vaultText: () => profile.vaultText,
    diffLines: diffLines as never,
    toUnifiedDiff: toUnifiedDiff as never,
    languages: SNIPPET_LANGUAGES,
    maxTagDepth: MAX_TAG_DEPTH,
    isTagTooDeep: isTagTooDeep,
    version: '1.2.3',
    now: () => profile.now
  })
  return {
    send: (message): Promise<Reply | null> =>
      session.answerLine(
        typeof message === 'string' ? message : JSON.stringify(message)
      ) as Promise<Reply | null>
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
  return filesOf(profile)
    .activity()
    .map(({ tool, touched }) => ({ tool, touched }))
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
  const waiting = proposalInbox(() => pathsOf(profile).inbox).proposals(
    profile.key ?? Buffer.alloc(0),
    profile.now
  )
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
