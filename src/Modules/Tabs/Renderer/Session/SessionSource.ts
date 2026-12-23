import type { TabsStore } from '../Store/TabsStore'

export type SessionSource = Pick<TabsStore, 'activeId' | 'tabs' | 'liveDocument' | 'saveSession'>
