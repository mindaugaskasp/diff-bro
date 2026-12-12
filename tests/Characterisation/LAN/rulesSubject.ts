// The one file that knows where the rules of pairing, sending and revoking
// live. The suites beside it are frozen through the conversion; only these
// bindings move. Identity keys are made by Sharing, which is still legacy.
import * as legacyAcks from '../../../src/main/lan/acks.js'
import * as legacyInbox from '../../../src/main/lan/lanInbox.js'
import * as legacyItems from '../../../src/main/lan/lanItems.js'
import * as legacySettings from '../../../src/main/lan/lanSettings.js'
import * as legacyStore from '../../../src/main/lan/lanStore.js'
import * as legacyCodes from '../../../src/main/lan/pairingCode.js'
import * as legacyPending from '../../../src/main/lan/pendingNotices.js'
import * as legacyRevoke from '../../../src/main/lan/revoke.js'
import { createIdentityKeys } from '../../../src/main/sealing.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── identity keys, as Sharing makes them ─────────────────────────────────────

export interface Identity {
  readonly priv: { readonly sign: string; readonly box: string }
  readonly pub: { readonly sign: string; readonly box: string }
}

export function newIdentity(): Identity {
  return ask(createIdentityKeys) as Identity
}

// ── pairing codes ────────────────────────────────────────────────────────────

export const CODE_ALPHABET = legacyCodes.CODE_ALPHABET as string
export const CODE_LENGTH = legacyCodes.CODE_LENGTH as number

export function newNonce(): string {
  return ask(legacyCodes.newNonce) as string
}

export function commitmentOf(nonce: string): string {
  return ask(legacyCodes.commitmentOf, nonce) as string
}

export function isRevealValid(commit: unknown, nonce: unknown): boolean {
  return ask(legacyCodes.isRevealValid, commit, nonce) as boolean
}

export interface Exchange {
  readonly holderFp: string
  readonly adderFp: string
  readonly holderNonce: string
  readonly adderNonce: string
}

export function pairingCode(exchange: Exchange): string {
  return ask(legacyCodes.pairingCode, exchange) as string
}

export function confirmCode(code: string): string {
  return ask(legacyCodes.confirmCode, code) as string
}

export function isCodeMatch(expected: unknown, typed: unknown): boolean {
  return ask(legacyCodes.codesMatch, expected, typed) as boolean
}

export function normalizeCode(text: unknown): string | null {
  return ask(legacyCodes.normalizeCode, text) as string | null
}

export function formatCode(code: string): string {
  return ask(legacyCodes.formatCode, code) as string
}

// ── signed acknowledgements ──────────────────────────────────────────────────

export interface Acked {
  readonly kind: string
  readonly digest: string
  readonly isOk: boolean
  readonly reason?: string
}

const legacyAcked = ({ isOk, ...others }: Acked): Fields => ({ ...others, ok: isOk })

export function digestOf(bytes: Buffer): string {
  return ask(legacyAcks.digestOf, bytes) as string
}

export function signedAck(priv: Identity['priv'], acked: Acked): string {
  return ask(legacyAcks.signAck, priv, legacyAcked(acked)) as string
}

export function isAckValid(signKey: unknown, acked: Acked, signature: unknown): boolean {
  return ask(legacyAcks.verifyAck, signKey, legacyAcked(acked), signature) as boolean
}

// ── stop-sharing notices ─────────────────────────────────────────────────────

export const REVOKE_TTL_MS = legacyRevoke.REVOKE_TTL_MS

export interface Notice {
  readonly type: 'revoke'
  readonly fp: string
  // When it was signed.
  readonly at: number
  readonly sig: string
}

export function signedRevoke(signing: {
  priv: Identity['priv']
  fp: string
  // Who it is for: a notice for one person is no notice for another.
  recipient: string
  when: number
}): Notice {
  const { priv, recipient, when } = signing
  return ask(legacyRevoke.signRevoke, {
    priv,
    fp: signing.fp,
    to: recipient,
    at: when
  }) as Notice
}

export interface TrustedKey {
  readonly fingerprint: string
  readonly label: string
  readonly sign?: string
  readonly addedAt?: number | string
}

// Who a notice is from, or null when it is not one to act on.
export function revokerOf(
  notice: unknown,
  known: { trusted: readonly TrustedKey[]; me: string; now: number }
): { fp: string; name: string } | null {
  return ask(legacyRevoke.verifyRevoke, notice, known) as { fp: string; name: string } | null
}

// Notices that could not be delivered, kept by who they are for.
export function pendingAt(file: string, now: number): Readonly<Record<string, unknown>> {
  return ask(legacyPending.readPending, file, now) as Readonly<Record<string, unknown>>
}

export function keepPending(
  ...[file, recipient, notice, now]: [string, string, unknown, number]
): void {
  ask(legacyPending.keepPending, file, recipient, notice, now)
}

export function takePending(file: string, recipient: string, now: number): unknown {
  return ask(legacyPending.takePending, file, recipient, now)
}

// ── settings ─────────────────────────────────────────────────────────────────

export const SILENCE_CHOICES = legacySettings.SILENCE_CHOICES as readonly (number | string)[]
export const NAME_MAX = legacySettings.NAME_MAX as number

export interface Settings {
  readonly isEnabled: boolean
  readonly isVisible: boolean
  readonly hasPopups: boolean
  readonly silencedUntil: number
  readonly name: string
}

function settingsOf(legacy: unknown): Settings {
  const { enabled, visible, popups, silencedUntil, name } = legacy as Fields
  return {
    isEnabled: enabled === true,
    isVisible: visible === true,
    hasPopups: popups === true,
    silencedUntil: Number(silencedUntil),
    name: String(name)
  }
}

const legacyOf = ({ isEnabled, isVisible, hasPopups, silencedUntil, name }: Settings): Fields => ({
  enabled: isEnabled,
  visible: isVisible,
  popups: hasPopups,
  silencedUntil,
  name
})

export function shownComputerName(raw: unknown): string {
  return ask(legacySettings.cleanComputerName, raw) as string
}

export function defaultSettings(computer: unknown): Settings {
  return settingsOf(ask(legacySettings.defaultLanSettings, computer))
}

// What a settings file holds, read as settings whatever it holds.
export function normalizedSettings(saved: unknown, computer: unknown): Settings {
  return settingsOf(ask(legacySettings.normalizeLanSettings, saved, computer))
}

export function silencedBy(settings: Settings, choice: unknown, now: number): Settings {
  return settingsOf(ask(legacySettings.silence, legacyOf(settings), choice, now))
}

export function withPopups(settings: Settings, hasPopups: boolean): Settings {
  return settingsOf(ask(legacySettings.setPopups, legacyOf(settings), hasPopups))
}

export function isPopupShown(settings: Settings, now: number): boolean {
  return ask(legacySettings.arePopupsShown, legacyOf(settings), now) as boolean
}

export function settingsAt(file: string, computer: unknown): Settings {
  return settingsOf(ask(legacyStore.readLanSettings, file, computer))
}

export function keepSettings(file: string, settings: Settings): void {
  ask(legacyStore.writeLanSettings, file, legacyOf(settings))
}

// ── items ────────────────────────────────────────────────────────────────────

export const SNIPPET_TTL_MS = legacyItems.SNIPPET_TTL_MS
export const ENTRY_LIMITS = legacyItems.ITEM_LIMITS as Readonly<Record<string, number>>

export function snippetEntry(snippet: unknown, now: number): Fields {
  return ask(legacyItems.snippetEntry, snippet, now) as Fields
}

export function isValidEntry(entry: unknown): boolean {
  return ask(legacyItems.isValidItemEntry, entry) as boolean
}

export function offerSummary(record: unknown, opened: unknown): Fields {
  return ask(legacyItems.itemSummary, record, opened) as Fields
}

export function cleanFingerprints(fingerprints: unknown): string[] {
  return ask(legacyItems.cleanFps, fingerprints) as string[]
}

// The trusted keys for some fingerprints, or null when any is not trusted.
export function recipientsFor(
  fingerprints: readonly string[],
  trusted: readonly TrustedKey[]
): TrustedKey[] | null {
  const found = ask(legacyItems.resolveRecipients, fingerprints, trusted) as Fields
  return (found['recipients'] as TrustedKey[] | undefined) ?? null
}

export interface Delivered {
  readonly isOk: boolean
  readonly reason?: string
}

// What an answer to a sent item comes to, checked against who it was sent to.
export function deliveryOf(
  header: unknown,
  sentTo: { signKey: unknown; digest: string }
): Delivered {
  const { ok, reason } = ask(legacyItems.verifiedAck, header, sentTo) as Fields
  return typeof reason === 'string' ? { isOk: ok === true, reason } : { isOk: ok === true }
}

export function deliveryReport(
  deliveries: readonly ({ fp: string } & Delivered)[],
  trusted: readonly TrustedKey[]
): { sent: string[]; failed: { name: string; reason?: string }[] } {
  const legacy = deliveries.map(({ isOk, ...others }) => ({ ...others, ok: isOk }))
  const { sent, failed } = ask(legacyItems.deliveryReport, legacy, trusted) as Fields
  return { sent: sent as string[], failed: failed as { name: string; reason?: string }[] }
}

// ── the inbox of received items ──────────────────────────────────────────────

export const MAX_WAITING = legacyInbox.MAX_WAITING as number
export const MAX_PER_SENDER = legacyInbox.MAX_PER_SENDER as number

export function isOfferId(id: unknown): boolean {
  return ask(legacyInbox.isItemId, id) as boolean
}

export interface Arrival {
  readonly sealed: unknown
  readonly fromFp: string
  readonly now: number
  readonly expiresAt?: number
}

// The id it was kept under, or why it was not kept.
export function keepOffer(
  directory: string,
  arrival: Arrival
): { id: string } | { refusal: string } {
  const kept = ask(legacyInbox.writeItem, directory, arrival) as Fields
  return typeof kept['id'] === 'string' ? { id: kept['id'] } : { refusal: String(kept['error']) }
}

export function offerAt(directory: string, id: unknown): Fields | null {
  return ask(legacyInbox.readItem, directory, id) as Fields | null
}

export function offersIn(directory: string): Fields[] {
  return ask(legacyInbox.listItems, directory) as Fields[]
}

// An item that was opened or declined stays refused until it would have expired.
export function removeOffer(directory: string, id: unknown, now: number): void {
  ask(legacyInbox.removeItem, directory, id, now)
}

export function removeOffersFrom(directory: string, fromFp: string): void {
  ask(legacyInbox.removeItemsFrom, directory, fromFp)
}
