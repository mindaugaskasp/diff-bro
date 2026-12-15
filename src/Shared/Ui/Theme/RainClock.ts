import { type RainField, STEPS_PER_SECOND } from './RainField'

const STEP_MS = 1000 / STEPS_PER_SECOND

// Steps the field on a fixed beat, each step drawn in a frame of its own.
export class RainClock {
  private beat: ReturnType<typeof setInterval> | undefined
  private frame = 0

  public constructor(private readonly field: RainField) {}

  public start(): void {
    this.requestStep()
    this.beat = setInterval(() => {
      this.requestStep()
    }, STEP_MS)
  }

  public stop(): void {
    clearInterval(this.beat)
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private requestStep(): void {
    if (this.frame !== 0) return
    this.frame = requestAnimationFrame((time) => {
      this.frame = 0
      this.field.step(time)
    })
  }
}
