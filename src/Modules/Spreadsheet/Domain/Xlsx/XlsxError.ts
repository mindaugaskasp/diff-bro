import { DomainError } from '../../../../Shared/Kernel/DomainError'

export type XlsxErrorCode = 'bomb' | 'unzip' | 'format' | 'parse' | 'doctype'

export class XlsxError extends DomainError {
  public constructor(
    public override readonly code: XlsxErrorCode,
    message: string
  ) {
    super(message)
  }
}
