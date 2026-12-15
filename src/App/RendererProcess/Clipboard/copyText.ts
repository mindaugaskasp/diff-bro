import type { CopyText } from '../../../Shared/Ports/CopyText'

export const copyText: CopyText = (text) => window.api.copyText(text)
