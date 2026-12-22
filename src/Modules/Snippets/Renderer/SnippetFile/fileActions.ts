import type { Result } from '../../../../Shared/Kernel/Result'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import { t } from '../../../../Shared/Ui/Locale/t'
import { cleanTag } from '../../Domain/Tag/cleanTag'
import { EXAMPLE_SNIPPETS } from '../../Domain/Example/exampleSnippets'
import { createEntry } from '../Entry/createEntry'
import { parseSnippetImport } from '../../Domain/SnippetFile/parseSnippetImport'
import type { SnippetBundle } from '../../Domain/SnippetFile/SnippetBundle'
import { bundleOf } from './bundleOf'
import { keepBundleTags } from './keepBundleTags'
import { restoredDrafts } from './restoredDrafts'
import type { FileActions, ImportRefusal, SnippetSelf } from '../Library/SnippetStore'
import type { SnippetStorePorts } from '../Library/SnippetStorePorts'

type Bundling = Pick<FileActions, 'fullBundle' | 'restoreBundle'>
type Seeding = Pick<FileActions, 'seedExamples' | 'importFromFile'>
type Exporting = Pick<FileActions, 'exportAll' | 'exportTag'>
type Importing = Pick<FileActions, 'importSnippets'>
type Imported = Awaited<ReturnType<FileActions['importSnippets']>>

function bundling(): Bundling & ThisType<SnippetSelf> {
  return {
    async fullBundle(): Promise<SnippetBundle> {
      return bundleOf(this, this.entries)
    },
    async restoreBundle(bundle): Promise<void> {
      keepBundleTags(this, bundle)
      for (const draft of restoredDrafts(bundle)) await this.create(draft)
    }
  }
}

function seeding(ports: SnippetStorePorts): Seeding & ThisType<SnippetSelf> {
  return {
    // Never marked: a seeded row is not one the person made.
    async seedExamples(): Promise<Result<null, string>> {
      for (const { nameKey, tags, ...seed } of EXAMPLE_SNIPPETS) {
        const draft = { ...seed, tags: [...tags], name: t(nameKey), shouldMark: false }
        const created = await createEntry(this, ports, draft)
        if (!created.ok) {
          this.keyError = created.error
          return created
        }
      }
      return ok(null)
    },
    async importFromFile(): Promise<Result<number, string>> {
      const file = await ports.desk.pickTextFile()
      if (file === null) return err('cancelled')
      if (typeof file.content !== 'string') return ok(0)
      const parsed = parseSnippetImport(
        file.content,
        typeof file.name === 'string' ? file.name : ''
      )
      if (!parsed.ok) return parsed
      const made: (string | null)[] = []
      for (const draft of parsed.value)
        made.push(await this.create({ ...draft, shouldMark: false }))
      return ok(made.filter((id) => id !== null).length)
    }
  }
}

function exporting({ client }: SnippetStorePorts): Exporting & ThisType<SnippetSelf> {
  return {
    async exportAll(passphrase): Promise<Result<{ path: string }, string>> {
      const bundle = await bundleOf(this, this.entries)
      return client.exportSnippets({ bundle, passphrase, defaultName: 'diffbro-snippets' })
    },
    async exportTag(name, passphrase): Promise<Result<{ path: string }, string>> {
      const tag = cleanTag(name)
      const isCarried = (tags: readonly string[]): boolean =>
        tag === '' ? tags.length === 0 : tags.includes(tag)
      const bundle = await bundleOf(
        this,
        this.entries.filter((entry) => isCarried(entry.tags))
      )
      return client.exportSnippets({
        bundle,
        passphrase,
        defaultName: tag === '' ? 'default' : tag
      })
    }
  }
}

function importing({ client, desk }: SnippetStorePorts): Importing & ThisType<SnippetSelf> {
  const refusalOf = (code: string): ImportRefusal => ({
    code,
    message: code === 'cancelled' ? '' : desk.refusalText(code)
  })
  return {
    // The signer is resolved in main from the trust store, by the key that
    // signed and never by the fingerprint the file states.
    async importSnippets(passphrase): Promise<Imported> {
      const opened = await client.importSnippets({ passphrase })
      if (!opened.ok) return err(refusalOf(opened.error))
      const trusted = await desk.trustedKeys()
      const signer = trusted.find((key) => key.fingerprint === opened.value.signer)
      await this.restoreBundle(opened.value.bundle)
      const signerNote = signer
        ? t('snippetNotices.signedByTrustedKey', { label: signer.label })
        : t('snippetNotices.signedButNotByAny')
      return ok({ ...opened.value, signerNote })
    }
  }
}

export function fileActions(ports: SnippetStorePorts): FileActions & ThisType<SnippetSelf> {
  return { ...bundling(), ...seeding(ports), ...exporting(ports), ...importing(ports) }
}
