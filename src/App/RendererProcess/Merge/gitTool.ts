import type { GitToolClient } from '../../../Modules/Merge/renderer'
import type { GitTool } from '../../../Modules/Settings/renderer'

const client = (): GitToolClient => window.api

export const gitTool: GitTool = {
  status: async () => {
    const answer = await client().gitToolStatus({})
    return answer.ok ? answer.value : null
  },
  turn: async (isOn) => (isOn ? client().registerGitTool({}) : client().unregisterGitTool({}))
}
