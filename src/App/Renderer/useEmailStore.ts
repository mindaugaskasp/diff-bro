import { type MailClient, createEmailStore } from '../../Modules/Mail/renderer'
import { persistence } from './persistence'
import { showNotice } from './showNotice'

const mailHandoff: MailClient['mailHandoff'] = (request) => window.api.mailHandoff(request)

export const useEmailStore = createEmailStore({ persistence, showNotice, mailHandoff })
