import { describe, expect, it } from 'vitest'
import LauncherFooter from '../../../../../src/Modules/QuickLook/Renderer/Components/LauncherFooter.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const hintsOf = (enterKey: string | null, isMac: boolean): string[] =>
  mountComponent(LauncherFooter, { enterKey, isMac })
    .findAll('.ql-foot-hint')
    .map((hint) => hint.textContent.replaceAll(/\s+/g, ' ').trim())

describe('LauncherFooter', () => {
  it('names what Enter does and spells chords with ⌘ on a Mac', () => {
    expect(hintsOf('quickLookResults.enter.edit', true)).toEqual([
      '↑↓ Navigate',
      '↵ Edit',
      '⌘C Copy',
      '⌘↵ Open in Diff Bro',
      '⌘N New',
      'Esc Close'
    ])
  })

  it('leaves Enter out when it does nothing, and spells chords with Ctrl elsewhere', () => {
    expect(hintsOf(null, false)).toEqual([
      '↑↓ Navigate',
      'Ctrl+C Copy',
      'Ctrl+↵ Open in Diff Bro',
      'Ctrl+N New',
      'Esc Close'
    ])
  })
})
