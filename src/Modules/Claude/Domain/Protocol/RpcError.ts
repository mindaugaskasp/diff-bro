// A refusal a client is told of, by its code and in words that are safe to send.
export class RpcError extends Error {
  public constructor(
    public readonly rpcCode: number,
    message: string
  ) {
    super(message)
    this.name = 'RpcError'
  }
}
