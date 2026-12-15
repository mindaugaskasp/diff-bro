import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { ProgramChoiceService } from '../Application/ProgramChoiceService'
import { browseProgramChannel } from '../Contract/BrowseProgramChannel'
import { chooseProgramChannel } from '../Contract/ChooseProgramChannel'
import { disableLanguageChannel } from '../Contract/DisableLanguageChannel'
import { enableLanguageChannel } from '../Contract/EnableLanguageChannel'
import { findProgramsChannel } from '../Contract/FindProgramsChannel'
import { runnerStatusChannel } from '../Contract/RunnerStatusChannel'
import { setStopAfterChannel } from '../Contract/SetStopAfterChannel'
import { useProgramPathChannel } from '../Contract/UseProgramPathChannel'

export function choiceRoutes(choice: ProgramChoiceService): Route[] {
  return [
    route(runnerStatusChannel, () => ok(choice.status())),
    route(enableLanguageChannel, ({ language }, caller) => choice.enable(language, caller)),
    route(browseProgramChannel, ({ language }, caller) => choice.browse(language, caller)),
    route(chooseProgramChannel, ({ language, index }) => choice.choose(language, index)),
    route(useProgramPathChannel, (typed, caller) => choice.usePath(typed, caller)),
    route(findProgramsChannel, ({ language }) => choice.findAgain(language)),
    route(disableLanguageChannel, ({ language }) => choice.change(language, { isEnabled: false })),
    route(setStopAfterChannel, ({ language, minutes }) =>
      choice.change(language, { stopAfterMinutes: minutes })
    )
  ]
}
