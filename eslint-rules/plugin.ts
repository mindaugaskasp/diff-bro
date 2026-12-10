import { maxClassLines } from './rules/maxClassLines.ts'
import { maxConstructorDependencies } from './rules/maxConstructorDependencies.ts'
import { maxPublicMethods } from './rules/maxPublicMethods.ts'
import { bannedVocabulary } from './rules/naming/bannedVocabulary.ts'
import { getIsAllowlisted } from './rules/naming/getIsAllowlisted.ts'
import { ioVerbIsAsync } from './rules/naming/ioVerbIsAsync.ts'
import { mutatorReturnsNothing } from './rules/naming/mutatorReturnsNothing.ts'
import { noBareModifier } from './rules/naming/noBareModifier.ts'
import { predicateReadsAsQuestion } from './rules/naming/predicateReadsAsQuestion.ts'
import { readerDoesNotMutate } from './rules/naming/readerDoesNotMutate.ts'
import { noInheritance } from './rules/noInheritance.ts'
import { noPublicMutableField } from './rules/noPublicMutableField.ts'
import { preferGuardClause } from './rules/preferGuardClause.ts'

export const NAMING_RULES = {
  'naming/banned-vocabulary': bannedVocabulary,
  'naming/get-is-allowlisted': getIsAllowlisted,
  'naming/io-verb-is-async': ioVerbIsAsync,
  'naming/mutator-returns-nothing': mutatorReturnsNothing,
  'naming/no-bare-modifier': noBareModifier,
  'naming/predicate-reads-as-question': predicateReadsAsQuestion,
  'naming/reader-does-not-mutate': readerDoesNotMutate
}

export const DESIGN_RULES = {
  'max-class-lines': maxClassLines,
  'max-constructor-dependencies': maxConstructorDependencies,
  'max-public-methods': maxPublicMethods,
  'no-inheritance': noInheritance,
  'no-public-mutable-field': noPublicMutableField,
  'prefer-guard-clause': preferGuardClause
}

export const plugin = {
  meta: { name: 'eslint-plugin-diffbro' },
  rules: { ...NAMING_RULES, ...DESIGN_RULES }
}
