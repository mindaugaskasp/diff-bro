import * as monaco from 'monaco-editor'
import type { Tokenizer } from '../../../Modules/ImageExport/renderer'

// The editor's tokenizer. A plain colouring is enough for most grammars,
// but JSON's only registers once a model of that language has been made:
// making one and letting it go costs no page and starts the load.
export const codeTokenizer: Tokenizer = {
  warm: (language): void => {
    monaco.editor.createModel('', language).dispose()
  },
  tokenize: (body, language) => monaco.editor.tokenize(body, language)
}
