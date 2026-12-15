import type { TabLike } from '../Tab/DiffTab'

interface PromptKeys {
  readonly titleKey: string
  readonly bodyKey: string
}

const ONE: PromptKeys = {
  titleKey: 'tabCloseDialog.closeComparison',
  bodyKey: 'tabCloseDialog.closingOne'
}
const ONE_SNIPPET: PromptKeys = {
  titleKey: 'tabCloseDialog.closeSnippet',
  bodyKey: 'tabCloseDialog.closingOneSnippet'
}
const MANY: PromptKeys = {
  titleKey: 'tabCloseDialog.closeComparisons',
  bodyKey: 'tabCloseDialog.closingMany'
}
const MANY_WITH_SNIPPET: PromptKeys = {
  titleKey: 'tabCloseDialog.closeTabs',
  bodyKey: 'tabCloseDialog.closingManyTabs'
}

// The words that ask before unsaved tabs close, for what is closing.
export function closePromptKeys(risky: readonly TabLike[]): PromptKeys {
  const hasSnippet = risky.some((tab) => tab?.kind === 'snippet')
  if (risky.length > 1) return hasSnippet ? MANY_WITH_SNIPPET : MANY
  return hasSnippet ? ONE_SNIPPET : ONE
}
