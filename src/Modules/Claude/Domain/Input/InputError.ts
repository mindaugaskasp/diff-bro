import { DomainError } from '../../../../Shared/Kernel/DomainError'

// What a Claude client sent is not what a tool takes. The message is for the
// client, so it names the argument and never echoes its content.
export class InputError extends DomainError {
  public readonly code = 'bad-input'
}
