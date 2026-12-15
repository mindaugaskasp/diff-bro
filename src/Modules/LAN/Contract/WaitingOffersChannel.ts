import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { z } from '../../../Shared/Kernel/z'
import { OfferSummarySchema } from './OfferSummarySchema'

export const waitingOffersChannel = defineChannel({
  name: 'lan:items',
  method: 'waitingOffers',
  request: z.object({}),
  response: resultSchema(z.array(OfferSummarySchema), z.never())
})
