/**
 * Engine layout.
 *
 * The table-check engine used to live in one 2,182-line file. It is split here
 * into cohesive modules so that no single file has to be read at once:
 *
 *   rows-types.ts        public types and the engine parameter vocabulary
 *   rows-helpers.ts      parameter readers, cell lookup, context and column probes
 *   rows-presence.ts     presence, enumeration and pattern checks
 *   rows-dates.ts        date parse/bound/age checks
 *   rows-values.ts       numeric cells, uniqueness, ordering, sums, group counts
 *   rows-text.ts         text, header and conditional checks
 *   rows-arithmetic.ts   checks that relate several numeric columns
 *   rows-quality.ts      capability, control-limit, derived-day and term checks
 *   rows-structure.ts    reference versions and ordered sequences
 *   rows-compare.ts      cross-field comparisons and date gaps
 *   rows-dispatch.ts     check-kind dispatch and report assembly
 *
 * This file stays the single public import path: it re-exports every name the
 * rest of the family imports, so call sites do not change.
 */

export type { Row, TableInput, TableCheckOptions } from './rows-types.ts'
export { ENGINE_PARAMETER_KEYS } from './rows-types.ts'
export { numberOf } from './rows-helpers.ts'
export { runTableCheck } from './rows-dispatch.ts'
