import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Arrival, KeptOffer, OfferInbox } from '../../Application/Ports/OfferInbox'
import { jsonFile } from './jsonFile'

interface Meta {
  readonly id: string
  readonly fromFp?: unknown
  readonly digest?: unknown
  readonly expiresAt?: unknown
  readonly bytes?: unknown
}

const MAX_WAITING = 50
const MAX_PER_SENDER = 10
// Every listing opens what waits, so one sender's items are capped by size too.
const MAX_SENDER_BYTES = 64 * 1024 * 1024
const WEEK_MS = 7 * 24 * 3600 * 1000
const OWNER_ONLY = 0o700
const SEEN = 'seen.json'
const FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.json$/
const FINGERPRINT = /^[0-9a-f]{32}$/

const AUTHENTICATED = ['iv', 'tag', 'ciphertext'] as const

// The bytes GCM authenticates, decoded: the outer object's field order, a list
// reordered or a field added would otherwise make a replay read as new.
function digestOf(sealed: unknown): string {
  const fields = fieldsOf(sealed)
  const hash = createHash('sha256')
  for (const name of AUTHENTICATED) {
    const bytes = Buffer.from(String(fields[name]), 'base64')
    hash.update(`${name}:${String(bytes.length)}:`).update(bytes)
  }
  return hash.digest('hex')
}

function fieldsOf(found: unknown): Readonly<Record<string, unknown>> {
  return typeof found === 'object' && found !== null ? { ...found } : {}
}

// The expiry is the sender's claim. Past a week, or no time at all, it would
// keep a digest in the seen list for ever, or not at all.
function seenUntil(expiresAt: number | undefined, now: number): number {
  const latest = now + WEEK_MS
  const isDated = typeof expiresAt === 'number' && Number.isFinite(expiresAt)
  return isDated ? Math.min(expiresAt, latest) : latest
}

const bytesOf = (meta: Meta): number => (typeof meta.bytes === 'number' ? meta.bytes : 0)

function isKept(record: Readonly<Record<string, unknown>>, id: string): boolean {
  const { fromFp, sealed } = record
  const isFromSomeone = typeof fromFp === 'string' && FINGERPRINT.test(fromFp)
  return record['id'] === id && isFromSomeone && sealed !== null && sealed !== undefined
}

// What was received and waits for the user: one sealed file each, named by an
// id that is no path. Capped per sender and in all, and an item that was let
// go of stays refused until it would have expired, so a replay is not a new offer.
export class OfferInboxGateway implements OfferInbox {
  public constructor(private readonly directory: () => string) {}

  public isOfferId(id: unknown): id is string {
    return typeof id === 'string' && FILE.test(`${id}.json`)
  }

  public keep(arrival: Arrival): { id: string } | { refusal: string } {
    const { sealed, fromFp, now, bytes = 0 } = arrival
    mkdirSync(this.directory(), { recursive: true, mode: OWNER_ONLY })
    const digest = digestOf(sealed)
    const refusal = this.refusalOf({ digest, fromFp, bytes }, now)
    if (refusal !== null) return { refusal }
    const id = randomUUID()
    const expiresAt = seenUntil(arrival.expiresAt, now)
    jsonFile.keepAt(this.metaPath(id), { fromFp, digest, expiresAt, bytes })
    jsonFile.keepAt(this.path(id), { v: 1, id, fromFp, receivedAt: now, sealed })
    return { id }
  }

  public offerAt(id: unknown): KeptOffer | null {
    if (!this.isOfferId(id)) return null
    const record = fieldsOf(jsonFile.parsedAt(this.path(id)))
    if (!isKept(record, id)) return null
    const { fromFp, receivedAt, sealed } = record
    return { v: 1, id, fromFp: String(fromFp), receivedAt: Number(receivedAt), sealed }
  }

  public offers(): KeptOffer[] {
    return this.ids().flatMap((id) => this.offerAt(id) ?? [])
  }

  public remove(id: unknown, now: number): void {
    if (!this.isOfferId(id)) return
    const { digest, expiresAt } = fieldsOf(jsonFile.parsedAt(this.metaPath(id)))
    if (typeof digest === 'string' && digest !== '') {
      jsonFile.keepAt(this.seenPath(), { ...this.liveSeen(now), [digest]: expiresAt })
    }
    rmSync(this.path(id), { force: true })
    rmSync(this.metaPath(id), { force: true })
  }

  public removeFrom(fromFp: string, now: number): void {
    for (const kept of this.offers()) if (kept.fromFp === fromFp) this.remove(kept.id, now)
  }

  private refusalOf(
    { digest, fromFp, bytes }: { digest: string; fromFp: string; bytes: number },
    now: number
  ): string | null {
    const waiting = this.metas()
    const isKnown = waiting.some((meta) => meta.digest === digest) || digest in this.liveSeen(now)
    if (isKnown) return 'duplicate'
    if (waiting.length >= MAX_WAITING) return 'inbox-full'
    const fromSender = waiting.filter((meta) => meta.fromFp === fromFp)
    const held = fromSender.reduce((sum, meta) => sum + bytesOf(meta), bytes)
    const isFull = fromSender.length >= MAX_PER_SENDER || held > MAX_SENDER_BYTES
    return isFull ? 'sender-full' : null
  }

  private liveSeen(now: number): Record<string, unknown> {
    const seen = Object.entries(fieldsOf(jsonFile.parsedAt(this.seenPath())))
    return Object.fromEntries(seen.filter(([, until]) => Number(until) > now))
  }

  private metas(): Meta[] {
    return this.ids().map((id) => ({ ...fieldsOf(jsonFile.parsedAt(this.metaPath(id))), id }))
  }

  private ids(): string[] {
    try {
      return readdirSync(this.directory()).flatMap((name) => FILE.exec(name)?.[1] ?? [])
    } catch {
      return []
    }
  }

  private path(id: string): string {
    return join(this.directory(), `${id}.json`)
  }

  private metaPath(id: string): string {
    return join(this.directory(), `${id}.meta.json`)
  }

  private seenPath(): string {
    return join(this.directory(), SEEN)
  }
}
