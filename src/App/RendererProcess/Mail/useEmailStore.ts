import { type MailClient, createEmailStore } from '../../../Modules/Mail/renderer'
import { persistence } from '../Persistence/persistence'
import { showNotice } from '../Comparison/showNotice'

const mailHandoff: MailClient['mailHandoff'] = (request) => window.api.mailHandoff(request)

export const useEmailStore = createEmailStore({ persistence, showNotice, mailHandoff })
