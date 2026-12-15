export class BadRequestError extends Error {
  public constructor(channelName: string) {
    super(`bad-request: ${channelName}`)
    this.name = 'BadRequestError'
  }
}
