import type { Asking } from '../Application/Ports/Asking'
import type { Language } from '../Domain/Language/Language'
import { LANGUAGE_LABEL_KEYS } from '../Domain/Language/languageLabelKeys'
import type { NativeDialogs } from './NativeDialogs'

type Translate = (key: string, named?: Readonly<Record<string, string>>) => string

const GO_ON = 1

// The warnings a user answers before a program is found, adopted or first run.
export class RunnerDialogsGateway implements Asking {
  public constructor(
    private readonly native: NativeDialogs,
    private readonly translate: Translate
  ) {}

  public async isFirstRunConfirmed(caller: unknown): Promise<boolean> {
    return this.isConfirmed(caller, {
      message: this.translate('runner.confirmTitle'),
      detail: this.translate('runner.confirmDetail'),
      button: this.translate('runner.run')
    })
  }

  public async isEnableConfirmed(caller: unknown, language: Language): Promise<boolean> {
    const named = { language: this.translate(LANGUAGE_LABEL_KEYS[language]) }
    return this.isConfirmed(caller, {
      message: this.translate('runner.enableTitle', named),
      detail: this.translate('runner.enableDetail', named),
      button: this.translate('runner.continue')
    })
  }

  public async isTypedPathConfirmed(
    caller: unknown,
    { language, path }: { language: Language; path: string }
  ): Promise<boolean> {
    return this.isConfirmed(caller, {
      message: this.translate('runner.useTitle', {
        language: this.translate(LANGUAGE_LABEL_KEYS[language])
      }),
      detail: this.translate('runner.useDetail', { path }),
      button: this.translate('runner.use')
    })
  }

  public async pickedProgram(caller: unknown, language: Language): Promise<string | null> {
    const named = { language: this.translate(LANGUAGE_LABEL_KEYS[language]) }
    return this.native.pickedFile(caller, this.translate('runner.pickTitle', named))
  }

  private async isConfirmed(
    caller: unknown,
    asked: { message: string; detail: string; button: string }
  ): Promise<boolean> {
    const buttons = [this.translate('common.cancel'), asked.button]
    const pressed = await this.native.choice(caller, {
      message: asked.message,
      detail: asked.detail,
      buttons
    })
    return pressed === GO_ON
  }
}
