// The one file that knows where the TextTools module's code lives. The suites
// beside it were frozen through the conversion; only these bindings moved.
import {
  FORMAT_TYPES as MODULE_FORMAT_TYPES,
  HASH_LABELS as MODULE_HASH_LABELS,
  JIRA_ACTIONS as MODULE_JIRA_ACTIONS,
  MARKDOWN_ACTIONS as MODULE_MARKDOWN_ACTIONS,
  MAX_RECENT_TOOLS as MODULE_MAX_RECENT_TOOLS,
  REGEX_FLAGS as MODULE_REGEX_FLAGS,
  REGEX_LIMITS,
  TOOLS as MODULE_TOOLS,
  TOOL_DIALOG_KEY as MODULE_TOOL_DIALOG_KEY,
  TOOL_DIALOG_SIZE as MODULE_TOOL_DIALOG_SIZE,
  TOOL_GROUPS as MODULE_TOOL_GROUPS,
  UUID_NAMESPACES as MODULE_UUID_NAMESPACES,
  XmlValidator,
  applyJiraAction as moduleApplyJiraAction,
  applyMarkdownAction as moduleApplyMarkdownAction,
  base64Decode as moduleBase64Decode,
  base64DecodeParts as moduleBase64DecodeParts,
  base64Encode as moduleBase64Encode,
  buildQuery as moduleBuildQuery,
  byteLength as moduleByteLength,
  decodeUrl as moduleDecodeUrl,
  describeUuid as moduleDescribeUuid,
  detectTextFormat as moduleDetectTextFormat,
  encodeUrl as moduleEncodeUrl,
  epochRows as moduleEpochRows,
  fileSize as moduleFileSize,
  formatAs as moduleFormatAs,
  formatJson as moduleFormatJson,
  formatSql as moduleFormatSql,
  formatUuid as moduleFormatUuid,
  formatXml as moduleFormatXml,
  jsonPath as moduleJsonPath,
  jwtClaims as moduleJwtClaims,
  matchingAlgorithm as moduleMatchingAlgorithm,
  namedTools as moduleNamedTools,
  noteRecent as moduleNoteRecent,
  nowEpoch as moduleNowEpoch,
  nowLocalInput as moduleNowLocalInput,
  parseJira as moduleParseJira,
  parseJiraInline as moduleParseJiraInline,
  parseJwt as moduleParseJwt,
  parseMarkdown as moduleParseMarkdown,
  parseMarkdownInline as moduleParseMarkdownInline,
  parseQuery as moduleParseQuery,
  parseXml as moduleParseXml,
  pickToEpoch as modulePickToEpoch,
  recentTools as moduleRecentTools,
  relativeTime as moduleRelativeTime,
  replaceAll as moduleReplaceAll,
  runRegex as moduleRunRegex,
  serializeJira as moduleSerializeJira,
  serializeMarkdown as moduleSerializeMarkdown,
  sortDeep as moduleSortDeep,
  stringifyJson as moduleStringifyJson,
  stringifyXml as moduleStringifyXml,
  suggestedFormatType as moduleSuggestedFormatType,
  toCanonicalUuid as moduleToCanonicalUuid,
  toolById as moduleToolById,
  toolHue as moduleToolHue,
  toolPaletteItems as moduleToolPaletteItems,
  toolRows as moduleToolRows,
  toolSections as moduleToolSections,
  toolTileGroups as moduleToolTileGroups,
  uuidV1 as moduleUuidV1,
  uuidV4 as moduleUuidV4,
  uuidV5 as moduleUuidV5,
  uuidV6 as moduleUuidV6,
  uuidV7 as moduleUuidV7,
  validateJson as moduleValidateJson,
  validateSql as moduleValidateSql,
  xpath as moduleXpath
} from '../../../src/Modules/TextTools/renderer'

export interface Validity {
  readonly isValid: boolean
  readonly error?: string
  readonly line?: number
  readonly column?: number
}

export type Detected = (Validity & { readonly kind: 'json' | 'xml' }) | null

export function detectTextFormat(content: string): Detected {
  return moduleDetectTextFormat(content)
}

export function validateJson(content: string): Validity {
  return moduleValidateJson(content)
}

export function formatJson(content: string): string {
  return moduleFormatJson(content)
}

export function validateXml(content: string): Validity {
  return new XmlValidator(content).validate()
}

export function formatXml(content: string): string {
  return moduleFormatXml(content)
}

export function formatSql(sql: string): string {
  return moduleFormatSql(sql)
}

export function validateSql(sql: string): Validity {
  return moduleValidateSql(sql)
}

export interface FormatType {
  readonly id: string
  readonly labelKey: string
}

export const FORMAT_TYPES: readonly FormatType[] = MODULE_FORMAT_TYPES

export function suggestedFormatType(language: string | undefined, content: string): string {
  return moduleSuggestedFormatType(language, content)
}

export type Formatted = { readonly ok: true; readonly text: string } | { readonly ok: false }

export function formatAs(type: string, content: string): Formatted {
  return moduleFormatAs(type, content)
}

export function sortDeep(tree: unknown): unknown {
  return moduleSortDeep(tree)
}

export function stringifyJson(tree: unknown, mode?: 'pretty' | 'minify' | 'sort'): string {
  return moduleStringifyJson(tree, mode)
}

export interface PathOutcome<TMatch> {
  readonly matches?: readonly TMatch[]
  readonly error?: string
}

export function jsonPath(root: unknown, path: string): PathOutcome<unknown> {
  return moduleJsonPath(root, path)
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
  return moduleParseXml(text)
}

export function stringifyXml(text: string, mode?: 'pretty' | 'minify'): string {
  return moduleStringifyXml(text, mode)
}

export function xpath(root: XmlNode, path: string): PathOutcome<XmlNode | string> {
  return moduleXpath(root, path)
}

export interface Base64Choices {
  readonly isUrlSafe?: boolean
  readonly shouldWrap?: boolean
}

export function base64Encode(text: string, choices: Base64Choices = {}): string {
  return moduleBase64Encode(text, choices)
}

export function base64Decode(text: string): string {
  return moduleBase64Decode(text)
}

export function base64DecodeParts(text: string): string {
  return moduleBase64DecodeParts(text)
}

export function byteLength(text: string): number {
  return moduleByteLength(text)
}

export interface UrlChoices {
  readonly isComponent?: boolean
}

export function encodeUrl(text: string, choices: UrlChoices = {}): string {
  return moduleEncodeUrl(text, choices.isComponent)
}

export function decodeUrl(text: string, choices: UrlChoices = {}): string {
  return moduleDecodeUrl(text, choices.isComponent)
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
  return moduleParseQuery(url)
}

export function buildQuery(stem: string, params: readonly QueryParam[]): string {
  return moduleBuildQuery(stem, params)
}

export const UUID_NAMESPACES = MODULE_UUID_NAMESPACES

export function uuidV1(now?: number): string {
  return moduleUuidV1(now)
}

export function uuidV4(): string {
  return moduleUuidV4()
}

export function uuidV5(namespace: string, name: string): Promise<string> {
  return moduleUuidV5(namespace, name)
}

export function uuidV6(now?: number): string {
  return moduleUuidV6(now)
}

export function uuidV7(now?: number): string {
  return moduleUuidV7(now)
}

export interface UuidChoices {
  readonly form?: 'canonical' | 'hex' | 'urn' | 'braced'
  readonly isUpper?: boolean
}

export function formatUuid(uuid: string, choices: UuidChoices = {}): string {
  return moduleFormatUuid(uuid, choices)
}

export function describeUuid(uuid: string): { readonly version: number; readonly variant: string } {
  return moduleDescribeUuid(uuid)
}

export function toCanonicalUuid(text: string): string {
  return moduleToCanonicalUuid(text)
}

export type EpochUnit = 'seconds' | 'millis'
export type TimeZone = 'UTC' | 'Local'

export interface LabelledText {
  readonly key: string
  readonly text: string
}

export function nowEpoch(unit?: EpochUnit, moment?: number): string {
  return moduleNowEpoch(unit, moment)
}

export function relativeTime(gap: number): string {
  return moduleRelativeTime(gap)
}

export function epochRows(
  text: string,
  choices?: { readonly unit?: EpochUnit },
  now?: number
): readonly LabelledText[] {
  return moduleEpochRows(text, choices?.unit, now)
}

export function pickToEpoch(
  local: string,
  choices: { readonly unit?: EpochUnit; readonly zone?: TimeZone } = {}
): string {
  return modulePickToEpoch(local, choices)
}

export function nowLocalInput(zone?: TimeZone, moment?: Date): string {
  return moduleNowLocalInput(zone, moment)
}

export interface JwtOutcome {
  readonly header?: unknown
  readonly payload?: unknown
  readonly error?: string
}

export function parseJwt(token: string): JwtOutcome {
  return moduleParseJwt(token)
}

interface TimeClaim {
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
  return moduleJwtClaims(header, payload, now)
}

export const HASH_LABELS: Readonly<Record<string, string>> = MODULE_HASH_LABELS

export interface DigestMatch {
  readonly algorithm: string | null
  readonly isChecked: boolean
}

export function matchingAlgorithm(
  expected: string,
  digests: Readonly<Record<string, string>> | undefined
): DigestMatch {
  return moduleMatchingAlgorithm(expected, digests)
}

export function fileSize(bytes: number | undefined): string {
  return moduleFileSize(bytes)
}

export const REGEX_FLAGS: readonly string[] = MODULE_REGEX_FLAGS
export const MAX_SUBJECT = REGEX_LIMITS.maxSubject
export const MAX_MATCHES = REGEX_LIMITS.maxMatches
export const TIME_BUDGET_MS = REGEX_LIMITS.timeBudgetMs

export interface RegexSearch {
  readonly pattern: string
  readonly flags?: readonly string[]
}

interface RegexMatch {
  readonly index: number
  readonly text: string
  readonly groups: readonly { readonly name: string; readonly text?: string | undefined }[]
}

export interface RegexOutcome {
  readonly error?: string
  readonly matches: readonly RegexMatch[]
  readonly segments: readonly { readonly text: string; readonly isMatch: boolean }[]
  readonly isTruncated: boolean
  readonly isCapped: boolean
}

export function runRegex(search: RegexSearch, subject: string, now?: () => number): RegexOutcome {
  return moduleRunRegex(search, subject, now)
}

export interface Replaced {
  readonly output?: string
  readonly error?: string
}

export function replaceAll(search: RegexSearch, subject: string, replacement: string): Replaced {
  return moduleReplaceAll(search, subject, replacement)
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

export const JIRA_ACTIONS: readonly ToolbarAction[] = MODULE_JIRA_ACTIONS
export const MARKDOWN_ACTIONS: readonly ToolbarAction[] = MODULE_MARKDOWN_ACTIONS

function rangeOf(edited: Selection | null): Selection | null {
  return edited && { text: edited.text, start: edited.start, end: edited.end }
}

export function applyJiraAction(id: string, selection: Selection): Selection | null {
  return rangeOf(moduleApplyJiraAction(id, selection))
}

export function applyMarkdownAction(id: string, selection: Selection): Selection | null {
  return rangeOf(moduleApplyMarkdownAction(id, selection))
}

// A parsed document: blocks of inline runs. Held loosely, because the suites
// compare whole trees and hand half-formed ones to the serialisers.
export type Tree = readonly unknown[]

type Drafts = Parameters<typeof moduleSerializeJira>[0]

export function parseJira(source: string | null | undefined): Tree {
  return moduleParseJira(source)
}

export function parseJiraInline(text: string): Tree {
  return moduleParseJiraInline(text)
}

export function parseMarkdown(source: string | null | undefined): Tree {
  return moduleParseMarkdown(source)
}

export function parseMarkdownInline(text: string): Tree {
  return moduleParseMarkdownInline(text)
}

export function serializeJira(blocks: unknown): string {
  return moduleSerializeJira(blocks as Drafts)
}

export function serializeMarkdown(blocks: unknown): string {
  return moduleSerializeMarkdown(blocks as Drafts)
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

export const TOOLS = MODULE_TOOLS
export const MAX_RECENT_TOOLS = MODULE_MAX_RECENT_TOOLS
export const TOOL_DIALOG_SIZE = MODULE_TOOL_DIALOG_SIZE
export const TOOL_DIALOG_KEY = MODULE_TOOL_DIALOG_KEY

export function toolById(id: string): Tool | undefined {
  return moduleToolById(id)
}

export function recentTools(ids: Ids, limit?: number): readonly Tool[] {
  return moduleRecentTools(ids, limit)
}

export function toolRows(pinnedIds: Ids, limit?: number): readonly ToolRow[] {
  return moduleToolRows(pinnedIds, limit)
}

export function namedTools(
  rows: readonly Tool[],
  translate: (key: string) => string
): readonly NamedTool[] {
  return moduleNamedTools(rows, translate)
}

export function noteRecent(ids: Ids, id: string): readonly string[] {
  return moduleNoteRecent(ids, id)
}

export function toolSections(ids: Ids): readonly ToolSection[] {
  return moduleToolSections(ids)
}

export function toolPaletteItems(ids: Ids): readonly PaletteTool[] {
  return moduleToolPaletteItems(ids)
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

export const TOOL_GROUPS: readonly ToolGroup[] = MODULE_TOOL_GROUPS

export function toolHue(id: string): string {
  return moduleToolHue(id)
}

export function toolTileGroups<TTool extends { readonly id: string }>(
  tools: readonly TTool[],
  pinnedIds: readonly string[]
): readonly TileGroup<TTool>[] {
  return moduleToolTileGroups(tools, pinnedIds)
}
