// The one file that knows where the TextTools module's code lives. The suites
// beside it are frozen through the conversion; only these bindings move.
import * as legacyBase64 from '../../../src/renderer/src/utils/base64.js'
import * as legacyEpoch from '../../../src/renderer/src/utils/epoch.js'
import * as legacyFormatType from '../../../src/renderer/src/utils/formatType.js'
import * as legacyHash from '../../../src/renderer/src/utils/hash.js'
import * as legacyJiraMarkup from '../../../src/renderer/src/utils/jiraMarkup.js'
import * as legacyJiraRender from '../../../src/renderer/src/utils/jiraRender.js'
import * as legacyJiraSerialize from '../../../src/renderer/src/utils/jiraSerialize.js'
import * as legacyJson from '../../../src/renderer/src/utils/json.js'
import * as legacyJwt from '../../../src/renderer/src/utils/jwt.js'
import * as legacyMarkdownMarkup from '../../../src/renderer/src/utils/markdownMarkup.js'
import * as legacyMarkdownRender from '../../../src/renderer/src/utils/markdownRender.js'
import * as legacyMarkdownSerialize from '../../../src/renderer/src/utils/markdownSerialize.js'
import * as legacyRegex from '../../../src/renderer/src/utils/regex.js'
import * as legacySql from '../../../src/renderer/src/utils/sqlFormat.js'
import * as legacyTextFormats from '../../../src/renderer/src/utils/textFormats.js'
import * as legacyToolGroups from '../../../src/renderer/src/utils/toolGroups.js'
import * as legacyTools from '../../../src/renderer/src/utils/tools.js'
import * as legacyUrl from '../../../src/renderer/src/utils/url.js'
import * as legacyUuid from '../../../src/renderer/src/utils/uuid.js'
import * as legacyXml from '../../../src/renderer/src/utils/xml.js'

type Names = Readonly<Record<string, string>>

// The suites speak the converted module's names; the legacy code has its own.
const SUITE_NAMES: Names = {
  valid: 'isValid',
  expired: 'isExpired',
  notYetValid: 'isNotYetValid',
  truncated: 'isTruncated',
  capped: 'isCapped',
  match: 'isMatch',
  checked: 'isChecked',
  pinned: 'isPinned',
  ordered: 'isOrdered',
  task: 'isTask',
  value: 'text',
  base: 'stem'
}

const LEGACY_NAMES: Names = Object.fromEntries(
  Object.entries(SUITE_NAMES).map(([legacyName, suiteName]) => [suiteName, legacyName])
)

function withNames(tree: unknown, names: Names): unknown {
  if (Array.isArray(tree)) return tree.map((node: unknown) => withNames(node, names))
  if (tree === null || typeof tree !== 'object') return tree
  return Object.fromEntries(
    Object.entries(tree).map(([key, node]) => [names[key] ?? key, withNames(node, names)])
  )
}

const inSuiteNames = (tree: unknown): unknown => withNames(tree, SUITE_NAMES)
const inLegacyNames = (tree: unknown): unknown => withNames(tree, LEGACY_NAMES)

// The suites feed the surface loosely typed and malformed input on purpose;
// this is where that input is cast in and the answer cast out.
function askLegacy(legacyFunction: unknown, ...given: readonly unknown[]): unknown {
  return (legacyFunction as (...passed: readonly unknown[]) => unknown)(...given)
}

export interface Validity {
  readonly isValid: boolean
  readonly error?: string
  readonly line?: number
  readonly column?: number
}

export type Detected = (Validity & { readonly kind: 'json' | 'xml' }) | null

export function detectTextFormat(content: string): Detected {
  return inSuiteNames(askLegacy(legacyTextFormats.detectTextFormat, content)) as Detected
}

export function validateJson(content: string): Validity {
  return inSuiteNames(askLegacy(legacyTextFormats.validateJson, content)) as Validity
}

export function formatJson(content: string): string {
  return askLegacy(legacyTextFormats.formatJson, content) as string
}

export function validateXml(content: string): Validity {
  return inSuiteNames(askLegacy(legacyTextFormats.validateXml, content)) as Validity
}

export function formatXml(content: string): string {
  return askLegacy(legacyTextFormats.formatXml, content) as string
}

export function formatSql(sql: string): string {
  return askLegacy(legacySql.formatSql, sql) as string
}

export function validateSql(sql: string): Validity {
  return inSuiteNames(askLegacy(legacySql.validateSql, sql)) as Validity
}

export interface FormatType {
  readonly id: string
  readonly labelKey: string
}

export const FORMAT_TYPES = legacyFormatType.FORMAT_TYPES as readonly FormatType[]

export function suggestedFormatType(language: string | undefined, content: string): string {
  return askLegacy(legacyFormatType.suggestedFormatType, language, content) as string
}

export type Formatted = { readonly ok: true; readonly text: string } | { readonly ok: false }

export function formatAs(type: string, content: string): Formatted {
  return askLegacy(legacyFormatType.formatAs, type, content) as Formatted
}

export function sortDeep(tree: unknown): unknown {
  return askLegacy(legacyJson.sortDeep, tree)
}

export function stringifyJson(tree: unknown, mode?: 'pretty' | 'minify' | 'sort'): string {
  return askLegacy(legacyJson.stringifyJson, tree, mode) as string
}

export interface PathOutcome<TMatch> {
  readonly matches?: readonly TMatch[]
  readonly error?: string
}

export function jsonPath(root: unknown, path: string): PathOutcome<unknown> {
  return askLegacy(legacyJson.jsonPath, root, path) as PathOutcome<unknown>
}

export interface XmlNode {
  readonly name: string
  readonly attrs: readonly (readonly [string, string])[]
  readonly children: readonly XmlNode[]
  readonly text: string
}

export interface XmlOutcome {
  readonly root?: XmlNode
  readonly error?: string
  readonly line?: number
  readonly column?: number
}

export function parseXml(text: string): XmlOutcome {
  return askLegacy(legacyXml.parseXml, text) as XmlOutcome
}

export function stringifyXml(text: string, mode?: 'pretty' | 'minify'): string {
  return askLegacy(legacyXml.stringifyXml, text, mode) as string
}

export function xpath(root: XmlNode, path: string): PathOutcome<XmlNode | string> {
  return askLegacy(legacyXml.xpath, root, path) as PathOutcome<XmlNode | string>
}

export interface Base64Choices {
  readonly isUrlSafe?: boolean
  readonly shouldWrap?: boolean
}

export function base64Encode(text: string, choices: Base64Choices = {}): string {
  const legacyChoices = { urlSafe: choices.isUrlSafe, wrap: choices.shouldWrap }
  return askLegacy(legacyBase64.base64Encode, text, legacyChoices) as string
}

export function base64Decode(text: string): string {
  return askLegacy(legacyBase64.base64Decode, text) as string
}

export function base64DecodeParts(text: string): string {
  return askLegacy(legacyBase64.base64DecodeParts, text) as string
}

export function byteLength(text: string): number {
  return askLegacy(legacyBase64.byteLength, text) as number
}

export interface UrlChoices {
  readonly isComponent?: boolean
}

export function encodeUrl(text: string, choices: UrlChoices = {}): string {
  return askLegacy(legacyUrl.encodeUrl, text, { component: choices.isComponent }) as string
}

export function decodeUrl(text: string, choices: UrlChoices = {}): string {
  return askLegacy(legacyUrl.decodeUrl, text, { component: choices.isComponent }) as string
}

export interface QueryParam {
  readonly key: string
  readonly text: string
}

export interface Query {
  readonly stem: string
  readonly params: readonly QueryParam[]
}

export function parseQuery(url: string): Query {
  return inSuiteNames(askLegacy(legacyUrl.parseQuery, url)) as Query
}

export function buildQuery(stem: string, params: readonly QueryParam[]): string {
  return askLegacy(legacyUrl.buildQuery, stem, inLegacyNames(params)) as string
}

export const UUID_NAMESPACES = legacyUuid.UUID_NAMESPACES as Readonly<
  Record<'DNS' | 'URL' | 'OID' | 'X500', string>
>

export function uuidV1(now?: number): string {
  return askLegacy(legacyUuid.uuidV1, now) as string
}

export function uuidV4(): string {
  return askLegacy(legacyUuid.uuidV4) as string
}

export function uuidV5(namespace: string, name: string): Promise<string> {
  return askLegacy(legacyUuid.uuidV5, namespace, name) as Promise<string>
}

export function uuidV6(now?: number): string {
  return askLegacy(legacyUuid.uuidV6, now) as string
}

export function uuidV7(now?: number): string {
  return askLegacy(legacyUuid.uuidV7, now) as string
}

export interface UuidChoices {
  readonly form?: 'canonical' | 'hex' | 'urn' | 'braced'
  readonly isUpper?: boolean
}

export function formatUuid(uuid: string, choices: UuidChoices = {}): string {
  const legacyChoices = { form: choices.form, upper: choices.isUpper }
  return askLegacy(legacyUuid.formatUuid, uuid, legacyChoices) as string
}

export function describeUuid(uuid: string): { readonly version: number; readonly variant: string } {
  return askLegacy(legacyUuid.uuidInfo, uuid) as { version: number; variant: string }
}

export function toCanonicalUuid(text: string): string {
  return askLegacy(legacyUuid.toCanonicalUuid, text) as string
}

export type EpochUnit = 'seconds' | 'millis'
export type TimeZone = 'UTC' | 'Local'

export interface LabelledText {
  readonly key: string
  readonly text: string
}

export function nowEpoch(unit?: EpochUnit, moment?: number): string {
  return askLegacy(legacyEpoch.nowEpoch, unit, moment) as string
}

export function relativeTime(gap: number): string {
  return askLegacy(legacyEpoch.relativeTime, gap) as string
}

export function epochRows(
  text: string,
  choices?: { readonly unit?: EpochUnit },
  now?: number
): readonly LabelledText[] {
  return inSuiteNames(askLegacy(legacyEpoch.epochRows, text, choices, now)) as LabelledText[]
}

export function pickToEpoch(
  local: string,
  choices: { readonly unit?: EpochUnit; readonly zone?: TimeZone } = {}
): string {
  const legacyChoices = { unit: choices.unit, tz: choices.zone }
  return askLegacy(legacyEpoch.pickToEpoch, local, legacyChoices) as string
}

export function nowLocalInput(zone?: TimeZone, moment?: Date): string {
  return askLegacy(legacyEpoch.nowLocalInput, zone, moment) as string
}

export interface JwtOutcome {
  readonly header?: unknown
  readonly payload?: unknown
  readonly error?: string
}

export function parseJwt(token: string): JwtOutcome {
  return askLegacy(legacyJwt.parseJwt, token) as JwtOutcome
}

export interface TimeClaim {
  readonly key: string
  readonly epoch: number
  readonly when: string
  readonly relative: string
}

export interface JwtClaims {
  readonly alg: string
  readonly rows: readonly TimeClaim[]
  readonly isExpired: boolean
  readonly isNotYetValid: boolean
}

export function jwtClaims(header: unknown, payload: unknown, now?: number): JwtClaims {
  return inSuiteNames(askLegacy(legacyJwt.jwtClaims, header, payload, now)) as JwtClaims
}

export const HASH_LABELS = legacyHash.HASH_LABELS as Readonly<Record<string, string>>

export interface DigestMatch {
  readonly algorithm: string | null
  readonly isChecked: boolean
}

export function matchingAlgorithm(
  expected: string,
  digests: Readonly<Record<string, string>> | undefined
): DigestMatch {
  return inSuiteNames(askLegacy(legacyHash.matchingAlgorithm, expected, digests)) as DigestMatch
}

export function fileSize(bytes: number | undefined): string {
  return askLegacy(legacyHash.fileSize, bytes) as string
}

export const REGEX_FLAGS = legacyRegex.FLAGS as readonly string[]
export const MAX_SUBJECT = legacyRegex.MAX_SUBJECT
export const MAX_MATCHES = legacyRegex.MAX_MATCHES
export const TIME_BUDGET_MS = legacyRegex.TIME_BUDGET_MS

export interface RegexSearch {
  readonly pattern: string
  readonly flags?: readonly string[]
}

export interface RegexMatch {
  readonly index: number
  readonly text: string
  readonly groups: readonly { readonly name: string; readonly text?: string }[]
}

export interface RegexOutcome {
  readonly error?: string
  readonly matches: readonly RegexMatch[]
  readonly segments: readonly { readonly text: string; readonly isMatch: boolean }[]
  readonly isTruncated: boolean
  readonly isCapped: boolean
}

export function runRegex(search: RegexSearch, subject: string, now?: () => number): RegexOutcome {
  const clock = now === undefined ? {} : { now }
  return inSuiteNames(
    askLegacy(legacyRegex.runRegex, search.pattern, search.flags, subject, clock)
  ) as RegexOutcome
}

export interface Replaced {
  readonly output?: string
  readonly error?: string
}

export function replaceAll(search: RegexSearch, subject: string, replacement: string): Replaced {
  return askLegacy(
    legacyRegex.replaceAll,
    search.pattern,
    search.flags,
    subject,
    replacement
  ) as Replaced
}

export interface ToolbarAction {
  readonly id: string
  readonly labelKey: string
  readonly syntax: string
  readonly icon?: string
  readonly text?: string
}

export interface Selection {
  readonly text: string
  readonly start: number
  readonly end: number
}

export const JIRA_ACTIONS = legacyJiraMarkup.JIRA_ACTIONS as readonly ToolbarAction[]
export const MARKDOWN_ACTIONS = legacyMarkdownMarkup.MARKDOWN_ACTIONS as readonly ToolbarAction[]

export function applyJiraAction(id: string, selection: Selection): Selection | null {
  return askLegacy(legacyJiraMarkup.applyJiraAction, id, selection) as Selection | null
}

export function applyMarkdownAction(id: string, selection: Selection): Selection | null {
  return askLegacy(legacyMarkdownMarkup.applyMarkdownAction, id, selection) as Selection | null
}

// A parsed document: blocks of inline runs. Held loosely, because the suites
// compare whole trees and hand half-formed ones to the serialisers.
export type Tree = readonly unknown[]

export function parseJira(source: string | null | undefined): Tree {
  return inSuiteNames(askLegacy(legacyJiraRender.parseJira, source)) as Tree
}

export function parseJiraInline(text: string): Tree {
  return inSuiteNames(askLegacy(legacyJiraRender.parseInline, text)) as Tree
}

export function parseMarkdown(source: string | null | undefined): Tree {
  return inSuiteNames(askLegacy(legacyMarkdownRender.parseMarkdown, source)) as Tree
}

export function parseMarkdownInline(text: string): Tree {
  return inSuiteNames(askLegacy(legacyMarkdownRender.parseInline, text)) as Tree
}

export function serializeJira(blocks: unknown): string {
  return askLegacy(legacyJiraSerialize.serializeJira, inLegacyNames(blocks)) as string
}

export function serializeMarkdown(blocks: unknown): string {
  return askLegacy(legacyMarkdownSerialize.serializeMarkdown, inLegacyNames(blocks)) as string
}

export interface Tool {
  readonly id: string
  readonly nameKey: string
  readonly icon: string
  readonly kindKey: string
  readonly descKey: string
  readonly action: string
}

export type ToolRow = Tool & { readonly isPinned: boolean }
export type PaletteTool = Tool & { readonly sectionKey: string }
export type NamedTool = Tool & { readonly name: string; readonly kind: string }

export interface ToolSection {
  readonly labelKey: string
  readonly items: readonly Tool[]
}

type Ids = readonly string[] | undefined

export const TOOLS = legacyTools.TOOLS as readonly Tool[]
export const MAX_RECENT_TOOLS = legacyTools.MAX_RECENT_TOOLS
export const TOOL_DIALOG_SIZE = legacyTools.TOOL_DIALOG_SIZE
export const TOOL_DIALOG_KEY = legacyTools.TOOL_DIALOG_KEY

export function toolById(id: string): Tool | undefined {
  return askLegacy(legacyTools.toolById, id) as Tool | undefined
}

export function recentTools(ids: Ids, limit?: number): readonly Tool[] {
  return askLegacy(legacyTools.recentTools, ids, limit) as Tool[]
}

export function toolRows(pinnedIds: Ids, limit?: number): readonly ToolRow[] {
  return inSuiteNames(askLegacy(legacyTools.toolRows, pinnedIds, limit)) as ToolRow[]
}

export function namedTools(
  rows: readonly Tool[],
  translate: (key: string) => string
): readonly NamedTool[] {
  return askLegacy(legacyTools.namedTools, rows, translate) as NamedTool[]
}

export function noteRecent(ids: Ids, id: string): readonly string[] {
  return askLegacy(legacyTools.noteRecent, ids, id) as string[]
}

export function toolSections(ids: Ids): readonly ToolSection[] {
  return askLegacy(legacyTools.toolSections, ids) as ToolSection[]
}

export function toolPaletteItems(ids: Ids): readonly PaletteTool[] {
  return askLegacy(legacyTools.toolPaletteItems, ids) as PaletteTool[]
}

export interface ToolGroup {
  readonly hue: string
  readonly labelKey: string
  readonly ids: readonly string[]
}

export interface TileGroup<TTool> {
  readonly key: string
  readonly labelKey: string
  readonly tools: readonly TTool[]
}

export const TOOL_GROUPS = legacyToolGroups.TOOL_GROUPS as readonly ToolGroup[]

export function toolHue(id: string): string {
  return askLegacy(legacyToolGroups.toolHue, id) as string
}

export function toolTileGroups<TTool extends { readonly id: string }>(
  tools: readonly TTool[],
  pinnedIds: readonly string[]
): readonly TileGroup<TTool>[] {
  return askLegacy(legacyToolGroups.toolTileGroups, tools, pinnedIds) as TileGroup<TTool>[]
}
