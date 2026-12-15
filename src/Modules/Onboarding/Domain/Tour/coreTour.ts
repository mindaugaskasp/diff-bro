import type { Tour } from './Tour'

// The first tour, the one a fresh install is offered.
export const CORE_TOUR: Tour = {
  id: 'core',
  introducedIn: '0.16.0',
  nameKey: 'onboarding.core.name',
  summaryKey: 'onboarding.core.summary',
  hue: 'diff',
  icon: 'diff',
  labelKey: 'onboarding.tryIt',
  doneCard: {
    titleKey: 'onboarding.core.done.title',
    bodyKey: 'onboarding.core.done.more',
    footKey: 'onboarding.core.done.where',
    next: ['snippets', 'diagrams']
  },
  steps: [
    {
      id: 'drop',
      advanceOn: 'sample-opened',
      target: '[data-tour="sample-chips"]',
      inline: true,
      titleKey: 'onboarding.core.drop.title'
    },
    {
      id: 'save',
      advanceOn: 'sample-saved',
      target: '[data-tour="save"]',
      side: 'bottom',
      onTab: true,
      titleKey: 'onboarding.core.save.title',
      bodyKey: 'onboarding.core.save.body'
    },
    {
      id: 'find',
      advanceOn: 'sample-found',
      target: '[data-tour="search"]',
      side: 'right',
      titleKey: 'onboarding.core.find.title',
      bodyKey: 'onboarding.core.find.body'
    }
  ]
}
