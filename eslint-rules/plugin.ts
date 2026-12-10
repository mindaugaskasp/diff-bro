import { channelAnswersResult } from './rules/channelAnswersResult.ts'
import { channelRequiresSchemas } from './rules/channelRequiresSchemas.ts'
import { constructorInjectsInterfaces } from './rules/constructorInjectsInterfaces.ts'
import { maxClassLines } from './rules/maxClassLines.ts'
import { maxConstructorDependencies } from './rules/maxConstructorDependencies.ts'
import { maxPublicMethods } from './rules/maxPublicMethods.ts'
import { bannedVocabulary } from './rules/naming/bannedVocabulary.ts'
import { classRoleSuffix } from './rules/naming/classRoleSuffix.ts'
import { domainTermInGlossary } from './rules/naming/domainTermInGlossary.ts'
import { filenameMatchesExport } from './rules/naming/filenameMatchesExport.ts'
import { getIsAllowlisted } from './rules/naming/getIsAllowlisted.ts'
import { ioVerbIsAsync } from './rules/naming/ioVerbIsAsync.ts'
import { mutatorReturnsNothing } from './rules/naming/mutatorReturnsNothing.ts'
import { noBareModifier } from './rules/naming/noBareModifier.ts'
import { predicateReadsAsQuestion } from './rules/naming/predicateReadsAsQuestion.ts'
import { readerDoesNotMutate } from './rules/naming/readerDoesNotMutate.ts'
import { singleExport } from './rules/naming/singleExport.ts'
import { noInferredDuplicate } from './rules/noInferredDuplicate.ts'
import { noInheritance } from './rules/noInheritance.ts'
import { noKeyMaterialInContract } from './rules/noKeyMaterialInContract.ts'
import { noNewInApplication } from './rules/noNewInApplication.ts'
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

// Rules that read the src/Modules layout, so they say nothing about legacy JavaScript.
const LAYOUT_RULES = {
  'naming/class-role-suffix': classRoleSuffix,
  'naming/domain-term-in-glossary': domainTermInGlossary,
  'naming/filename-matches-export': filenameMatchesExport,
  'naming/single-export': singleExport,
  'channel-requires-schema': channelRequiresSchemas,
  'constructor-injects-interfaces': constructorInjectsInterfaces,
  'no-inferred-duplicate': noInferredDuplicate,
  'no-key-material-in-contract': noKeyMaterialInContract,
  'no-new-in-application': noNewInApplication,
  'result-at-boundary': channelAnswersResult
}

const DESIGN_RULES = {
  'max-class-lines': maxClassLines,
  'max-constructor-dependencies': maxConstructorDependencies,
  'max-public-methods': maxPublicMethods,
  'no-inheritance': noInheritance,
  'no-public-mutable-field': noPublicMutableField,
  'prefer-guard-clause': preferGuardClause
}

export const plugin = {
  meta: { name: 'eslint-plugin-diffbro' },
  rules: { ...NAMING_RULES, ...DESIGN_RULES, ...LAYOUT_RULES }
}
