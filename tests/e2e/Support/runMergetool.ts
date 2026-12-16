import { runSecondInstance } from './runSecondInstance.ts'

export const runMergetool = (profileDir: string, dir: string, file: string): Promise<void> =>
  runSecondInstance(profileDir, dir, ['mergetool', file, file, file])
