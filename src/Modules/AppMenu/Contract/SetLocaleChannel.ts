import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'

// The renderer's language only selects a catalogue bundled with the app;
// main normalises it and rebuilds the menus built from it.
export const setLocaleChannel = defineChannel({
  name: 'app:setLocale',
  method: 'setLocale',
  request: z.unknown(),
  response: resultSchema(z.null(), z.never())
})
