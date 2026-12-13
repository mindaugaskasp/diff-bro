import {
  type Cipher,
  type SnippetsClient,
  createSnippetStore
} from '../../../Modules/Snippets/renderer'
import { err } from '../../../Shared/Kernel/err'
import { persistence } from '../Persistence/persistence'
import { snippetDesk } from './snippetDesk'

const client: SnippetsClient = {
  exportSnippets: (request) => window.api.exportSnippets(request),
  importSnippets: (request) => window.api.importSnippets(request)
}

// A request main refuses for its shape is an answer, never a rejection: the
// library keeps its entries and says so.
const cipher: Cipher = {
  seal: async (text, bound) => {
    try {
      return await window.api.sealText({ plaintext: text, aad: bound })
    } catch {
      return err('bad-request')
    }
  },
  open: async (box, bound) => {
    try {
      return await window.api.openText({ box, aad: bound })
    } catch {
      return err('bad-request')
    }
  }
}

export const useSnippetStore = createSnippetStore({
  client,
  cipher,
  persistence,
  desk: snippetDesk
})
