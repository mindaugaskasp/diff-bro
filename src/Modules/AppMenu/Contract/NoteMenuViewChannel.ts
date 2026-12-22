import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { MenuViewSchema } from './MenuViewSchema'

// Main builds the native menu, so the window says what its View rows should name.
export const noteMenuViewChannel = defineChannel({
  name: 'app:noteMenuView',
  method: 'noteMenuView',
  request: MenuViewSchema,
  response: resultSchema(z.null(), z.never())
})
