import { blankSnapshot } from '../../../Modules/Tabs/renderer'
import {
  canIgnoreWhitespace,
  canSplitView,
  canStepChanges
} from '../../../Modules/Comparison/renderer'
import type { CommandRow } from './CommandRow'
import type { CommandStores } from './CommandStores'

// F7 is the merge view's own while it is open.
const stepChange =
  (delta: 1 | -1) =>
  ({ diff, merge }: CommandStores): void => {
    if (!merge.isOpen && canStepChanges(diff.view())) diff.stepChange(delta)
  }

// Each guard sits here, where every surface meets: hiding a toolbar control
// does nothing for the shortcut, the menu item or the palette.
export const COMPARISON_COMMANDS: readonly CommandRow[] = [
  {
    action: 'open-left',
    run: ({ diff }: CommandStores): void => {
      void diff.pick('left')
    }
  },
  {
    action: 'open-right',
    run: ({ diff }: CommandStores): void => {
      void diff.pick('right')
    }
  },
  {
    action: 'swap',
    run: ({ diff }: CommandStores): void => {
      diff.swap()
    }
  },
  {
    action: 'copy-diff',
    run: ({ diff }: CommandStores): void => {
      void diff.copyDiff()
    }
  },
  {
    action: 'copy-diff-file',
    run: ({ diff }: CommandStores): void => {
      void diff.copyDiffAsFile()
    }
  },
  // One side verbatim; the store declines a side with no text, as its slot does.
  {
    action: 'copy-left',
    run: ({ diff }: CommandStores): void => {
      void diff.copySide('left')
    }
  },
  {
    action: 'copy-right',
    run: ({ diff }: CommandStores): void => {
      void diff.copySide('right')
    }
  },
  {
    action: 'apply-patch',
    run: async ({ diff, tabs }: CommandStores): Promise<void> => {
      const sides = await diff.patchedSides()
      if (sides) tabs.open({ ...blankSnapshot(), ...sides })
    }
  },
  {
    action: 'export-html',
    run: ({ diff }: CommandStores): void => {
      void diff.exportDiff()
    }
  },
  {
    action: 'import-snippets',
    run: ({ diff }: CommandStores): void => {
      void diff.importSnippets()
    }
  },
  // On a saved diff it would replace what the reader opened.
  {
    action: 'toggle-paste',
    run: ({ diff }: CommandStores): void => {
      if (!diff.isSavedDiff()) diff.togglePasteMode()
    }
  },
  {
    action: 'compare-with-text',
    run: ({ diff }: CommandStores): void => {
      diff.compareWithText()
    }
  },
  {
    action: 'toggle-split',
    run: ({ diff }: CommandStores): void => {
      if (canSplitView(diff.view())) diff.$patch({ renderSideBySide: !diff.renderSideBySide })
    }
  },
  {
    action: 'toggle-structure',
    run: ({ diff }: CommandStores): void => {
      if (diff.canCompareStructure()) diff.$patch({ semanticView: !diff.semanticView })
    }
  },
  {
    action: 'toggle-whitespace',
    run: ({ diff }: CommandStores): void => {
      if (canIgnoreWhitespace(diff.view()))
        diff.$patch({ ignoreTrimWhitespace: !diff.ignoreTrimWhitespace })
    }
  },
  { action: 'next-change', run: stepChange(1) },
  { action: 'previous-change', run: stepChange(-1) },
  {
    action: 'toggle-focus',
    run: ({ diff }: CommandStores): void => {
      if (diff.comparableKind() === 'diagram') diff.$patch({ diagramFocus: !diff.diagramFocus })
    }
  }
]
