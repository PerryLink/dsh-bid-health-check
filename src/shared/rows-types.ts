/**
 * Public types and parameter vocabulary of the table-check engine.
 *
 * Shared by every handler family; this module imports nothing so it can never
 * take part in an import cycle.
 */

/** One row of material, with both its own column names and the canonical ones. */
export interface Row {
  /** The row's display number: the declared one when the export carries it. */
  row: number
  /** Cell values, keyed by the material's own column names and the canonical field names. */
  fields: Record<string, string>
}

/** A parsed material: its rows, its header scalars and the columns it carried. */
export interface TableInput {
  /** Description of where the material came from. */
  target: string
  /** Scalar top-level values, keyed by canonical field name and by their own key. */
  header: Record<string, string>
  /** The rows, in the order the material listed them. */
  rows: Row[]
  /** Every column name encountered, for diagnostics. */
  columns: string[]
  /** Non-fatal notes from the reader. */
  warnings: string[]
}

/** Options every check receives from the plugin. */
export interface TableCheckOptions {
  /** Plugin name, used for the report and for issue ids. */
  plugin: string
  /** ISO instant of the check, used for date comparisons. */
  checkedAt: string
  /** Rules disabled by configuration; each appears in `skipped`. */
  disabledRules: string[]
  /** When non-empty, only these rules run. */
  onlyRules: string[]
  /** Note appended to every `skipped` reason. */
  skipNotes?: string
  /** Per-rule parameter overrides, merged over the rule pack's own check block. */
  overrides?: Record<string, Record<string, unknown>>
}

/** The parameter names the engine understands, for documentation and rule-pack review. */
export const ENGINE_PARAMETER_KEYS: readonly string[] = [
  'kind',
  'field',
  'fields',
  'values',
  'pattern',
  'relation',
  'min',
  'max',
  'positive',
  'tolerance',
  'threshold',
  'target',
  'maxLength',
  'minLength',
  'maxDays',
  'minShared',
  'minRows',
  'digits',
  'components',
  'coefficients',
  'expression',
  'resultField',
  'factorFields',
  'triggerField',
  'requiredField',
  'requiredFields',
  'conditionField',
  'conditionValues',
  'conditionPattern',
  'daysField',
  'fromField',
  'toField',
  'subtractField',
  'leftField',
  'rightField',
  'middleField',
  'lowerField',
  'upperField',
  'uclField',
  'lclField',
  'centerField',
  'rangeField',
  'sizeField',
  'cpField',
  'cpkField',
  'uslField',
  'lslField',
  'stdDevField',
  'meanField',
  'referenceField',
  'actualVersionField',
  'sameVersionField',
  'groupField',
  'versionField',
  'headerField',
  'fromLiteral',
  'toLiteral',
  'notBeforeField',
  'notAfterField',
  'notBefore',
  'notAfter',
  'highRiskKeywords',
  'requirementField',
  'evidenceField',
  'order',
  'terms',
  'fix',
]
