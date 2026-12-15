import { parse as parseYaml } from 'yaml'
import { lockPairOf } from '../../../Modules/Comparison/renderer'

type Side = Parameters<typeof lockPairOf>[0]

// The two sides as a pair of lockfiles, read with the app's YAML parser.
export const lockPair = (left: Side, right: Side): ReturnType<typeof lockPairOf> =>
  lockPairOf(left, right, parseYaml)
