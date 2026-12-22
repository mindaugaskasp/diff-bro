import type { ComparisonAdapter } from './ComparisonAdapter'
import type { LoadedFile } from './LoadedFile'

// The adapter that reads a file: the first to claim it. The order is the
// registry's, with the one that reads anything last.
export function resolveAdapter<TFile extends LoadedFile>(
  adapters: readonly [ComparisonAdapter<TFile>, ...ComparisonAdapter<TFile>[]],
  file: TFile | null | undefined
): ComparisonAdapter<TFile> {
  const [first] = adapters
  const last = adapters.reduce((_before, adapter) => adapter, first)
  return adapters.find((adapter) => adapter.isMatch(file)) ?? last
}
