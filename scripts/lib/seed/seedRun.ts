import { rmSync } from 'node:fs'
import { identityAt, vaultKeyAt } from './keychain.ts'
import { buildDiffs, buildSnippets, diffBinding, snippetBinding } from './libraryEntries.ts'
import type { DiffRecord, SnippetRecord } from './libraryEntries.ts'
import { type LibraryStores, notSeeded, putStore, tagRegistrar } from './libraryStores.ts'
import { replaceSeedKeys, sealShares } from './trustedKeys.ts'
import type { CleanPayload, FillPayload, SeedReport } from './workerContract.ts'
import type { CryptPort, ProfileFile, Keychain, SealingPort } from './workerPorts.ts'

export interface SeedContext {
  readonly profileFile: ProfileFile
  readonly keychain: Keychain
  readonly sealing: SealingPort
  readonly crypt: CryptPort
  readonly stores: LibraryStores
}

const profileDirOf = (profileFile: ProfileFile): string => profileFile('.').replace(/[/\\]\.$/, '')

export function runClean(context: SeedContext, payload: CleanPayload): SeedReport {
  const { snippetStore, vaultStore } = context.stores
  const before = (snippetStore.entries ?? []).length + (vaultStore.entries ?? []).length
  const snippets = notSeeded(snippetStore.entries, payload.seedTag)
  const diffs = notSeeded(vaultStore.entries, payload.seedTag)
  putStore(context.profileFile, 'snippets', { tags: snippetStore.tags ?? {}, entries: snippets })
  putStore(context.profileFile, 'vault', { entries: diffs })
  const seed = { recipients: [], keyPrefix: payload.keyPrefix }
  const keys = replaceSeedKeys(context.profileFile, seed, context.sealing)
  rmSync(payload.seedDir, { recursive: true, force: true })
  return {
    removed: before - snippets.length - diffs.length,
    keys: keys.removed,
    dataDir: profileDirOf(context.profileFile)
  }
}

// The entry shapes are duplicated from the stores, so drift would be a library the app cannot open.
function assertReadable(
  context: SeedContext,
  key: Buffer,
  written: { readonly snippets: SnippetRecord[]; readonly diffs: DiffRecord[] }
): void {
  const [snippet] = written.snippets
  const [diff] = written.diffs
  const isOpen = (box: SnippetRecord | DiffRecord, bound: string): boolean =>
    context.crypt.openText(key, { iv: box.iv, ['data']: box.data }, bound) !== null
  const isSnippetOpen = !snippet || isOpen(snippet, snippetBinding(snippet))
  const isDiffOpen = !diff || isOpen(diff, diffBinding(diff))
  if (!isSnippetOpen || !isDiffOpen) throw new Error('wrote entries this build cannot read back')
}

function fillLibrary(context: SeedContext, payload: FillPayload, key: Buffer): SeedReport {
  const { snippetStore, vaultStore } = context.stores
  const seal = (text: string, bound: string): ReturnType<SeedContext['crypt']['sealText']> =>
    context.crypt.sealText(key, text, bound)
  const tags = tagRegistrar(snippetStore.tags ?? {}, payload.palette)
  const snippets = buildSnippets(payload.snippets, tags.register, seal)
  const diffs = buildDiffs(payload.diffs, tags.register, seal)
  const keptSnippets = notSeeded(snippetStore.entries, payload.seedTag)
  const keptDiffs = notSeeded(vaultStore.entries, payload.seedTag)
  const entries = { tags: tags.registry, entries: [...snippets, ...keptSnippets] }
  putStore(context.profileFile, 'snippets', entries)
  putStore(context.profileFile, 'vault', { entries: [...diffs, ...keptDiffs] })
  assertReadable(context, key, { snippets, diffs })
  return {
    snippets: snippets.length,
    diffs: diffs.length,
    kept: keptSnippets.length + keptDiffs.length
  }
}

export function runSeed(context: SeedContext, payload: FillPayload): SeedReport {
  const key = vaultKeyAt(context.profileFile, context.keychain)
  const filled = fillLibrary(context, payload, key)
  const { added: trusted } = replaceSeedKeys(context.profileFile, payload, context.sealing)
  const identity = identityAt(context.profileFile, context.keychain, context.sealing)
  const request = { dir: payload.seedDir, specs: payload.sealed, trusted, identity }
  const sealed = sealShares(request, context.sealing)
  return { ...filled, keys: trusted.length, sealed, dataDir: profileDirOf(context.profileFile) }
}
