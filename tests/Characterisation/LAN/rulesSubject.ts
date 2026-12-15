// The one file that knows where the rules of pairing, sending and revoking
// live. The suites beside it were frozen through the conversion; only these
// bindings moved. Identity keys are made by Sharing, which is still legacy.
import { newIdentityKeys as createIdentityKeys } from '../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { cleanFingerprints as moduleCleanFingerprints } from '../../../src/Modules/LAN/Domain/Delivery/cleanFingerprints'
import { CODE_ALPHABET as MODULE_ALPHABET } from '../../../src/Modules/LAN/Domain/Pairing/codeAlphabet'
import { CODE_LENGTH as MODULE_CODE_LENGTH } from '../../../src/Modules/LAN/Domain/Pairing/codeLength'
import { defaultSettings as moduleDefaultSettings } from '../../../src/Modules/LAN/Domain/Setting/defaultSettings'
import { deliveryReport as moduleDeliveryReport } from '../../../src/Modules/LAN/Domain/Delivery/deliveryReport'
import { ENTRY_LIMITS as MODULE_ENTRY_LIMITS } from '../../../src/Modules/LAN/Domain/Offer/entryLimits'
import { formatCode as moduleFormatCode } from '../../../src/Modules/LAN/Domain/Pairing/formatCode'
import { isPopupShown as moduleIsPopupShown } from '../../../src/Modules/LAN/Domain/Notification/isPopupShown'
import { isValidEntry as moduleIsValidEntry } from '../../../src/Modules/LAN/Domain/Offer/isValidEntry'
import { normalizeCode as moduleNormalizeCode } from '../../../src/Modules/LAN/Domain/Pairing/normalizeCode'
import { normalizedSettings as moduleNormalizedSettings } from '../../../src/Modules/LAN/Domain/Setting/normalizedSettings'
import { offerSummary as moduleOfferSummary } from '../../../src/Modules/LAN/Domain/Offer/offerSummary'
import { recipientsFor as moduleRecipientsFor } from '../../../src/Modules/LAN/Domain/Delivery/recipientsFor'
import { shownComputerName as moduleShownComputerName } from '../../../src/Modules/LAN/Domain/Setting/shownComputerName'
import { SILENCE_CHOICES as MODULE_SILENCE_CHOICES } from '../../../src/Modules/LAN/Domain/Notification/silenceChoices'
import { silencedBy as moduleSilencedBy } from '../../../src/Modules/LAN/Domain/Notification/silencedBy'
import { snippetEntry as moduleSnippetEntry } from '../../../src/Modules/LAN/Domain/Offer/snippetEntry'
import { SNIPPET_TTL_MS as MODULE_SNIPPET_TTL } from '../../../src/Modules/LAN/Domain/Offer/snippetTtlMs'
import { withPopups as moduleWithPopups } from '../../../src/Modules/LAN/Domain/Notification/withPopups'
import { deliveryOf as moduleDeliveryOf } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/deliveryOf'
import { digestOf as moduleDigestOf } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/digestOf'
import { isAckValid as moduleIsAckValid } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/isAckValid'
import { OfferInboxGateway } from '../../../src/Modules/LAN/Infrastructure/Storage/OfferInboxGateway'
import { pairingCodes } from '../../../src/Modules/LAN/Infrastructure/Pairing/pairingCodes'
import { PendingNoticesGateway } from '../../../src/Modules/LAN/Infrastructure/Storage/PendingNoticesGateway'
import { revokerOf as moduleRevokerOf } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/revokerOf'
import { REVOKE_TTL_MS as MODULE_REVOKE_TTL } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/revokeTtlMs'
import { SettingsFileGateway } from '../../../src/Modules/LAN/Infrastructure/Storage/SettingsFileGateway'
import { signAck } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/signAck'
import { signRevoke } from '../../../src/Modules/LAN/Infrastructure/FrameCrypto/signRevoke'

type Fields = Readonly<Record<string, unknown>>

// ── identity keys, as Sharing makes them ─────────────────────────────────────

export interface Identity {
  readonly priv: { readonly sign: string; readonly box: string }
  readonly pub: { readonly sign: string; readonly box: string }
}

export function newIdentity(): Identity {
  return (createIdentityKeys as () => Identity)()
}

// ── pairing codes ────────────────────────────────────────────────────────────

export const CODE_ALPHABET: string = MODULE_ALPHABET
export const CODE_LENGTH: number = MODULE_CODE_LENGTH

export function newNonce(): string {
  return pairingCodes.newNonce()
}

export function commitmentOf(nonce: string): string {
  return pairingCodes.commitmentOf(nonce)
}

export function isRevealValid(commit: unknown, nonce: unknown): boolean {
  return pairingCodes.isRevealValid(commit, nonce)
}

export interface Exchange {
  readonly holderFp: string
  readonly adderFp: string
  readonly holderNonce: string
  readonly adderNonce: string
}

export function pairingCode(exchange: Exchange): string {
  return pairingCodes.pairingCode(exchange)
}

export function confirmCode(code: string): string {
  return pairingCodes.confirmCode(code)
}

export function isCodeMatch(expected: unknown, typed: unknown): boolean {
  return pairingCodes.isCodeMatch(expected, typed)
}

export function normalizeCode(text: unknown): string | null {
  return moduleNormalizeCode(text)
}

export function formatCode(code: string): string {
  return moduleFormatCode(code)
}

// ── signed acknowledgements ──────────────────────────────────────────────────

export interface Acked {
  readonly kind: string
  readonly digest: string
  readonly isOk: boolean
  readonly reason?: string
}

export function digestOf(bytes: Buffer): string {
  return moduleDigestOf(bytes)
}

export function signedAck(priv: Identity['priv'], acked: Acked): string {
  return signAck(priv, acked)
}

export function isAckValid(signKey: unknown, acked: Acked, signature: unknown): boolean {
  return moduleIsAckValid(signKey, acked, signature)
}

// ── stop-sharing notices ─────────────────────────────────────────────────────

export const REVOKE_TTL_MS = MODULE_REVOKE_TTL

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
  return signRevoke(signing)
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
  const { trusted, me: ownFp, now } = known
  return moduleRevokerOf(notice, { trusted, ownFp, now })
}

const noticesAt = (file: string): PendingNoticesGateway => new PendingNoticesGateway(() => file)

// Notices that could not be delivered, kept by who they are for.
export function pendingAt(file: string, now: number): Readonly<Record<string, unknown>> {
  return noticesAt(file).pending(now)
}

export function keepPending(
  ...[file, recipient, notice, now]: [string, string, unknown, number]
): void {
  noticesAt(file).keep(recipient, notice as Fields, now)
}

export function takePending(file: string, recipient: string, now: number): unknown {
  return noticesAt(file).take(recipient, now)
}

// ── settings ─────────────────────────────────────────────────────────────────

export const SILENCE_CHOICES: readonly (number | string)[] = MODULE_SILENCE_CHOICES
// The longest name a computer is shown under; the suite cuts a longer one to it.
export const NAME_MAX = 64

export interface Settings {
  readonly isEnabled: boolean
  readonly isVisible: boolean
  readonly hasPopups: boolean
  readonly silencedUntil: number
  readonly name: string
}

export function shownComputerName(raw: unknown): string {
  return moduleShownComputerName(raw)
}

export function defaultSettings(computer: unknown): Settings {
  return moduleDefaultSettings(computer)
}

// What a settings file holds, read as settings whatever it holds.
export function normalizedSettings(saved: unknown, computer: unknown): Settings {
  return moduleNormalizedSettings(saved, computer)
}

export function silencedBy(settings: Settings, choice: unknown, now: number): Settings {
  return moduleSilencedBy(settings, choice, now)
}

export function withPopups(settings: Settings, hasPopups: boolean): Settings {
  return moduleWithPopups(settings, hasPopups)
}

export function isPopupShown(settings: Settings, now: number): boolean {
  return moduleIsPopupShown(settings, now)
}

export function settingsAt(file: string, computer: unknown): Settings {
  return new SettingsFileGateway(() => file).settings(computer as string)
}

export function keepSettings(file: string, settings: Settings): void {
  new SettingsFileGateway(() => file).keep(settings)
}

// ── items ────────────────────────────────────────────────────────────────────

export const SNIPPET_TTL_MS = MODULE_SNIPPET_TTL
export const ENTRY_LIMITS: Readonly<Record<string, number>> = MODULE_ENTRY_LIMITS

export function snippetEntry(snippet: unknown, now: number): Fields {
  return moduleSnippetEntry(snippet as Fields, now)
}

export function isValidEntry(entry: unknown): boolean {
  return moduleIsValidEntry(entry)
}

export function offerSummary(record: unknown, opened: unknown): Fields {
  return { ...moduleOfferSummary(record as never, opened as never) }
}

export function cleanFingerprints(fingerprints: unknown): string[] {
  return moduleCleanFingerprints(fingerprints)
}

// The trusted keys for some fingerprints, or null when any is not trusted.
export function recipientsFor(
  fingerprints: readonly string[],
  trusted: readonly TrustedKey[]
): TrustedKey[] | null {
  return moduleRecipientsFor(fingerprints, trusted) as TrustedKey[] | null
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
  return moduleDeliveryOf(header, sentTo) as Delivered
}

export function deliveryReport(
  deliveries: readonly ({ fp: string } & Delivered)[],
  trusted: readonly TrustedKey[]
): { sent: string[]; failed: { name: string; reason?: string }[] } {
  return moduleDeliveryReport(deliveries, trusted) as ReturnType<typeof deliveryReport>
}

// ── the inbox of received items ──────────────────────────────────────────────

// The inbox's own caps; the suite fills it to each and one past.
export const MAX_WAITING = 50
export const MAX_PER_SENDER = 10

const inboxAt = (directory: string): OfferInboxGateway => new OfferInboxGateway(() => directory)

export function isOfferId(id: unknown): boolean {
  return inboxAt('').isOfferId(id)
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
  return inboxAt(directory).keep(arrival)
}

export function offerAt(directory: string, id: unknown): Fields | null {
  const kept = inboxAt(directory).offerAt(id)
  return kept && { ...kept }
}

export function offersIn(directory: string): Fields[] {
  return inboxAt(directory)
    .offers()
    .map((kept) => ({ ...kept }))
}

// An item that was opened or declined stays refused until it would have expired.
export function removeOffer(directory: string, id: unknown, now: number): void {
  inboxAt(directory).remove(id, now)
}

export function removeOffersFrom(directory: string, fromFp: string): void {
  inboxAt(directory).removeFrom(fromFp, Date.now())
}
