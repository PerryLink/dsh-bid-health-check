/**
 * Model-facing projection of a {@link Report}, delegated to `@perrylink/dsh-core/rule/runner`.
 */
import { buildAssertedCheckReportView } from '@perrylink/dsh-core/rule/runner'
import type { AssertedCheckReportView } from '@perrylink/dsh-core/rule/runner'
import { canonicalJson } from './shared/report.ts'
import { assertReportWording, DISCLAIMER } from './shared/wording.ts'
import type { Report } from './shared/report.ts'

export type ReportView = AssertedCheckReportView

export function buildView(report: Report): ReportView {
  return buildAssertedCheckReportView(report, {
    canonicalJson,
    disclaimer: DISCLAIMER,
    assertReportWording,
  })
}
