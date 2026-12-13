import { CORE_TOUR } from './coreTour'
import type { Tour } from './Tour'

// Literal copy keys, so check:i18n sees them; `{example}` and `{v2}` stand for the Diagrams snippets.

const SNIPPETS: Tour = {
  id: 'snippets',
  introducedIn: '0.16.0',
  nameKey: 'onboarding.snippets.name',
  summaryKey: 'onboarding.snippets.summary',
  hue: 'snippet',
  icon: 'code',
  labelKey: 'onboarding.snippets.label',
  steps: [
    {
      id: 'new',
      advanceOn: 'snippet-opened',
      target: '[data-tour="snippet-new"]',
      side: 'right',
      titleKey: 'onboarding.snippets.new.title',
      bodyKey: 'onboarding.snippets.new.body'
    },
    {
      id: 'blank',
      advanceOn: 'snippet-blank',
      target: '[data-tour="snippet-body"]',
      side: 'inside',
      ring: false,
      onTab: true,
      tokens: ['service', 'today'],
      actionKey: 'onboarding.snippets.blank.sample',
      titleKey: 'onboarding.snippets.blank.title',
      bodyKey: 'onboarding.snippets.blank.body'
    },
    {
      id: 'name-save',
      advanceOn: 'snippet-saved',
      target: '[data-tour="snippet-save"]',
      also: ['[data-tour="snippet-name"]'],
      side: 'bottom',
      onTab: true,
      titleKey: 'onboarding.snippets.save.title',
      bodyKey: 'onboarding.snippets.save.body'
    },
    {
      id: 'copy',
      advanceOn: 'snippet-filled',
      target: '[data-tour="snippet-copy"]',
      side: 'bottom',
      onTab: true,
      titleKey: 'onboarding.snippets.copy.title',
      bodyKey: 'onboarding.snippets.copy.body',
      alt: {
        target: '[data-tour="fill-dialog"]',
        side: 'right',
        titleKey: 'onboarding.snippets.fill.title',
        bodyKey: 'onboarding.snippets.fill.body'
      }
    }
  ]
}

const DIAGRAMS: Tour = {
  id: 'diagrams',
  introducedIn: '0.16.0',
  nameKey: 'onboarding.diagrams.name',
  summaryKey: 'onboarding.diagrams.summary',
  hue: 'inspect',
  icon: 'diagram',
  labelKey: 'onboarding.diagrams.label',
  doneCard: {
    titleKey: 'onboarding.diagrams.done.title',
    bodyKey: 'onboarding.diagrams.done.body'
  },
  steps: [
    {
      id: 'open',
      advanceOn: 'diagram-opened',
      target: '[data-snippet-id="{example}"]',
      side: 'right',
      titleKey: 'onboarding.diagrams.open.title',
      bodyKey: 'onboarding.diagrams.open.body'
    },
    {
      id: 'compare',
      advanceOn: 'diagram-compared',
      target: '[data-tour="snippet-compare"]',
      side: 'bottom',
      onTab: true,
      titleKey: 'onboarding.diagrams.compare.title',
      bodyKey: 'onboarding.diagrams.compare.body'
    },
    {
      id: 'drop',
      advanceOn: 'diagram-dropped',
      target: '[data-tour="pane-right"]',
      also: ['[data-snippet-id="{v2}"]'],
      zone: true,
      side: 'zone',
      onTab: true,
      nameKey: 'snippetNotices.exampleMermaidDiagramV2',
      titleKey: 'onboarding.diagrams.drop.title',
      bodyKey: 'onboarding.diagrams.drop.body'
    }
  ]
}

export const TOURS: readonly Tour[] = [CORE_TOUR, SNIPPETS, DIAGRAMS]
