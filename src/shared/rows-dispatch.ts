/**
 * Dispatch and report assembly.
 *
 * One switch maps a rule declared check.kind to its handler; the loop runs the
 * selected rules and collects findings and skip reasons; runTableCheck
 * assembles the report.
 */

import { issueId } from './report.ts'
import { formatBasis } from './rules.ts'
import { dataAge, dateCheck, noFutureDate } from './rows-dates.ts'
import { dateGap, thresholdCompare } from './rows-compare.ts'
import { fieldComparison, formula, intervalOrder, productOf, thresholdBelow, thresholdPresence } from './rows-arithmetic.ts'
import { str } from './rows-helpers.ts'
import { countPerGroup, numberCheck, sequenceCheck, sumCheck, sumToConstant, uniqueCheck } from './rows-values.ts'
import { capabilityIndex, controlLimits, derivedDays, sharedTerms } from './rows-quality.ts'
import { conditionalPresence, containsAny, headerEnum, headerPresence, highRiskEvidence, lengthCheck, minLength, textContains } from './rows-text.ts'
import { monotonicSequence, prefixOf, referenceVersion, sameVersionWithinGroup } from './rows-structure.ts'
import { enumCheck, patternCheck, presence, presenceAny } from './rows-presence.ts'
import type { Issue, Report, Severity } from './report.ts'
import type { Ruleset } from './rules.ts'
import type { CheckContext } from './rows-helpers.ts'
import type { TableCheckOptions, TableInput } from './rows-types.ts'

/** Run one check by its declared kind. */
export function runOneCheck(ctx: CheckContext): void {
  const kind = str(ctx.params, 'kind')
  switch (kind) {
    case 'presence':
      return presence(ctx)
    case 'presenceAny':
      return presenceAny(ctx)
    case 'enum':
      return enumCheck(ctx)
    case 'pattern':
      return patternCheck(ctx)
    case 'date':
      return dateCheck(ctx)
    case 'noFutureDate':
      return noFutureDate(ctx)
    case 'dataAge':
      return dataAge(ctx)
    case 'number':
      return numberCheck(ctx)
    case 'unique':
      return uniqueCheck(ctx)
    case 'sequence':
      return sequenceCheck(ctx)
    case 'sum':
      return sumCheck(ctx)
    case 'sumToConstant':
      return sumToConstant(ctx)
    case 'countPerGroup':
      return countPerGroup(ctx)
    case 'textContains':
      return textContains(ctx)
    case 'containsAny':
      return containsAny(ctx)
    case 'length':
      return lengthCheck(ctx)
    case 'minLength':
      return minLength(ctx)
    case 'headerPresence':
      return headerPresence(ctx)
    case 'headerEnum':
      return headerEnum(ctx)
    case 'conditionalPresence':
      return conditionalPresence(ctx)
    case 'highRiskEvidence':
      return highRiskEvidence(ctx)
    case 'thresholdPresence':
      return thresholdPresence(ctx)
    case 'thresholdBelow':
      return thresholdBelow(ctx)
    case 'fieldComparison':
      return fieldComparison(ctx)
    case 'intervalOrder':
      return intervalOrder(ctx)
    case 'productOf':
      return productOf(ctx)
    case 'formula':
      return formula(ctx)
    case 'capabilityIndex':
      return capabilityIndex(ctx)
    case 'controlLimits':
      return controlLimits(ctx)
    case 'derivedDays':
      return derivedDays(ctx)
    case 'sharedTerms':
      return sharedTerms(ctx)
    case 'referenceVersion':
      return referenceVersion(ctx)
    case 'sameVersionWithinGroup':
      return sameVersionWithinGroup(ctx)
    case 'monotonicSequence':
      return monotonicSequence(ctx)
    case 'prefixOf':
      return prefixOf(ctx)
    case 'thresholdCompare':
      return thresholdCompare(ctx)
    case 'dateGap':
      return dateGap(ctx)
    default:
      ctx.skip(
        kind === ''
          ? '规则库未配置 check.kind，本条不执行'
          : `规则库配置的 check.kind「${kind}」不是本引擎支持的检查类型，本条不执行`,
      )
  }
}

/** Run every rule, collecting issues and the reasons rules did not run. */
export function runChecks(
  input: TableInput,
  ruleset: Ruleset,
  options: TableCheckOptions,
): { issues: Issue[]; fired: Set<string>; reasons: Map<string, string> } {
  const issues: Issue[] = []
  const reasons = new Map<string, string>()
  const fired = new Set<string>()
  const disabled = new Set([...ruleset.disabled, ...options.disabledRules])
  const only = new Set(options.onlyRules)

  for (const rule of ruleset.rules) {
    // A disabled or unselected rule must not run at all. This loop used to ignore
    // both sets, so `disabledRules` and `onlyRules` only changed the `skipped`
    // list: the report carried findings for rules it simultaneously said had not
    // executed. A caller asking for one rule got all of them, plus a sentence
    // claiming the others never ran - a contradiction no reader can resolve, and
    // the kind of bug that looks like a passing test (both halves are "true").
    if (disabled.has(rule.id) || (only.size > 0 && !only.has(rule.id))) continue
    // A check reads its settings from one flat bag, layered in a fixed order: the
    // rule's own top-level params, then `params.check` (where the pack declares the
    // check), then the per-call override last so it wins.
    const declaredCheck =
      typeof rule.params.check === 'object' && rule.params.check !== null && !Array.isArray(rule.params.check)
        ? (rule.params.check as Record<string, unknown>)
        : {}
    const check: Record<string, unknown> = { ...rule.params, ...declaredCheck }
    delete check.check
    const override = options.overrides?.[rule.id]
    if (override !== undefined) Object.assign(check, override)
    delete check.check

    const ctx: CheckContext = {
      input,
      ruleId: rule.id,
      params: check,
      options,
      add: (locator, found, expected, fix) => {
        const issue: Issue = {
          id: issueId(ruleset.plugin, rule.id, locator),
          ruleId: rule.id,
          severity: rule.severity,
          locator,
          found,
          expected,
          basis: formatBasis(rule.basis, rule.alsoBasis ?? []),
        }
        if (fix !== undefined) issue.fix = fix
        issues.push(issue)
        fired.add(rule.id)
      },
      skip: (reason) => {
        reasons.set(rule.id, reason)
      },
    }
    runOneCheck(ctx)
  }

  return { issues, fired, reasons }
}

/** One skipped entry per disabled rule, whether or not the pack declares it. */
export function disabledAsSkipped(ruleset: Ruleset, disabled: string[], note: (reason: string) => string) {
  const byId = new Map(ruleset.rules.map((rule) => [rule.id, rule]))
  const out = []
  for (const ruleId of disabled) {
    const rule = byId.get(ruleId)
    out.push({
      rule: rule === undefined ? ruleId : rule.id,
      reason: note(rule === undefined ? '配置中禁用了该规则，但规则库中没有这一条' : '该规则在当前配置中被禁用'),
    })
  }
  return out
}

/**
 * Run a rule pack against a normalized table.
 * @param input - the table, with canonical field names attached.
 * @param ruleset - the validated rule pack.
 * @param options - plugin identity, clock value, rule selection and overrides.
 * @returns the report, with `skipped` listing every check that did not run.
 */
export function runTableCheck(input: TableInput, ruleset: Ruleset, options: TableCheckOptions): Report {
  const disabled = new Set([...ruleset.disabled, ...options.disabledRules])
  const only = new Set(options.onlyRules)
  const { issues, fired, reasons } = runChecks(input, ruleset, options)

  const withNote = (reason: string): string =>
    options.skipNotes === undefined || options.skipNotes === '' ? reason : `${reason}；${options.skipNotes}`
  const skipped = disabledAsSkipped(ruleset, [...disabled], withNote)
  const already = new Set(skipped.map((entry) => entry.rule))
  for (const [ruleId, reason] of reasons) {
    if (already.has(ruleId)) continue
    if (disabled.has(ruleId) || (only.size > 0 && !only.has(ruleId))) continue
    skipped.push({ rule: ruleId, reason: withNote(reason) })
    already.add(ruleId)
  }
  // A rule that ran and found nothing is NOT a skipped rule. The old code
  // pushed it here with "材料满足...未发现差异", and the view then labelled the
  // whole block "未执行的检查" — turning executed-clean into "did not run".
  // `skipped` now carries only rules that genuinely could not execute.
  if (only.size > 0) {
    const notSelected = ruleset.rules.filter((rule) => !only.has(rule.id) && !disabled.has(rule.id))
    if (notSelected.length > 0) {
      skipped.push({
        rule: notSelected.map((rule) => rule.id).join(','),
        reason: withNote(`本次调用通过 only 参数把执行范围限制为 ${[...only].join(', ')}，上列规则未执行`),
      })
    }
  }

  const summary: Record<Severity, number> = { error: 0, warn: 0, info: 0 }
  for (const issue of issues) summary[issue.severity] += 1

  return {
    plugin: options.plugin,
    target: input.target,
    checkedAt: options.checkedAt,
    rulesetVersion: ruleset.version,
    summary,
    issues,
    skipped,
  }
}
