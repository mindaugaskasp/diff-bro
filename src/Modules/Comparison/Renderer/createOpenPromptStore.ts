import { type StoreDefinition, defineStore } from 'pinia'

export interface OpenPrompt {
  // The file whose tab is still open, and the one just opened.
  readonly previous: string
  readonly next: string
}

export type OpenChoice = 'compare' | 'tab'

interface OpenPromptState {
  prompt: OpenPrompt | null
  settle: ((choice: OpenChoice) => void) | null
}

interface OpenPromptActions {
  ask: (prompt: OpenPrompt) => Promise<OpenChoice>
  choose: (choice: OpenChoice) => void
}

type OpenPromptSelf = OpenPromptState & OpenPromptActions
export type OpenPromptStoreDefinition = StoreDefinition<
  'openWith',
  OpenPromptState,
  Record<string, never>,
  OpenPromptActions
>

// The prompt that asks whether a file opened beside another still open is
// compared with it. Asking again answers the one before as a tab.
export function createOpenPromptStore(): OpenPromptStoreDefinition {
  const actions: OpenPromptActions & ThisType<OpenPromptSelf> = {
    async ask(prompt): Promise<OpenChoice> {
      this.settle?.('tab')
      this.prompt = prompt
      return new Promise((resolve) => {
        this.settle = resolve
      })
    },
    choose(choice): void {
      const { settle } = this
      this.prompt = null
      this.settle = null
      settle?.(choice)
    }
  }
  return defineStore('openWith', {
    state: (): OpenPromptState => ({ prompt: null, settle: null }),
    actions
  })
}
