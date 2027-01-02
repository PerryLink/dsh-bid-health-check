# Changelog

## [Unreleased]

## [0.1.21] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.1.20] - 2026-12-27

- Compatibility: support DeepSeek Harness `0.4.0-rc.1` and Node `>=24.9.0 <25 || >=26.13.1`.

## [0.1.18] - 2026-12-24

- Compatibility: align with DeepSeek Harness 0.4.0-alpha.1 (`dsh-v0.4.0-alpha.1`); refresh devDependencies/toolchain pins, append-only peer/engines clauses, and the five-language README verification stamps.

## [0.1.17] - 2026-12-23

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.1.16] - 2026-12-21

- Maintenance release: sync the latest repository state, metadata and documentation.

## [0.1.15] - 2026-12-20

- Add v2 modules, tests and main-entry wiring.


## [0.1.14] - 2026-12-18

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.4 and refresh the README verification stamps; devDependencies/toolchain pins are aligned to 0.3.0-rc.4 (engines.dsh/peers only append >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.1.13] - 2026-12-15

### Fixed

- Docs: add the missing `current version` line to README-es/pt/hi (`0.1.12`, matching `package.json`); remove 3 duplicate `DeepSeek Harness.` verification-stamp leftovers, keeping the single `dsh-v0.3.0-rc.1` (2026-12-12) line per README.

### Fixed

- Security, correctness, documentation, and DSH 0.3.x compatibility fixes from the 2026-12-14 audit; peer dependencies and docs aligned to the 0.3 line.

## [0.1.12] - 2026-12-13

### Changed

- Docs: the five-language README hero is now a **real tool-result-card screenshot** instead of an illustrative banner — `docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png`, captured with Playwright from the live DeepSeek Harness `dsh-v0.3.0-rc.1` Web UI rendering a fixture session whose tool result is this plugin's genuine `bid_health_check` output on the quickstart RequirementPack + `.docx` (11 items: 2 looked responded, 3 weak, 5 not located, 1 blocked by pack). `capture.json` and `screenshots.json` record the capture as `real: true` together with the session fixture, generation command, selectors and assertions. Generated banner/flow/demo images stay in docs/assets. No code/API change.

## [0.1.11] - 2026-12-13

### Changed

- Image assets are now labelled as **Illustrative mockup** (frames rendered from real command output, not screenshots): README captions/alt text were corrected, and `capture.json`/`screenshots.json` record the illustrative flag. No code/API change.

## [0.1.10] - 2026-12-13

### Changed

- README language filenames switched from `README.<lang>.md` to `README-<lang>.md` so the npm package page selects `README.md` (npm takes the alphabetically last `README*` file). Five-language switch links, `package.json#files`, and packaging checks were updated accordingly. No code/API change.

## [0.1.9] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-rc.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-rc.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.1.8] - 2026-12-12

- Compatibility: verify against DeepSeek Harness 0.3.0-alpha.1 and refresh the five-language README verification stamps; declared ranges are aligned to 0.3.0-alpha.1 (engines.dsh/peers only gain >=0.3.0-0 <0.4.0-0 where the previous range did not already admit it).

## [0.1.7] - 2026-12-05

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.4 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## [0.1.6] - 2026-11-22

### Changed

- Marketplace display metadata: icon, localized title/description, author.

## [0.1.5] - 2026-11-22

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.1 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## 0.1.1

- Require `dsh-table-ingest` `^0.2.1`, which adds the ZIP entry-count, per-entry and cumulative output budgets requested in the dshopen review. No rule or report change.

## 0.1.0

First release: consume a `RequirementsPack` and report, per requirement, where the
bid appears to answer it.

- Three states — `responded`, `weak`, `not-located` — and the third is not "missing".
  A bid may answer in a table, an appendix, or different words; the report says so in
  as many words, because presenting "not located" as "missing" is how a bidder comes
  to rewrite a section that was already there.
- **A rejection clause can never be scored `responded`.** It is a condition the
  bidder must meet, not a sentence to answer — no bid says 「我方同意被拒收」. Locating
  related text is still useful, so it caps at `weak` with the reason.
- Queue C passes through: a requirement the tender side could not extract reliably is
  reported as blocked by the pack, not graded against the bidder.
- Matching is by longest shared substring, not a term list. A term list scored the
  clause 「…未按照招标文件要求密封的…应当拒收」 as answered by a paragraph about
  sealing, because they share the phrase 招标文件要求密封. Four characters was also
  too loose (「投标截止时间」 matched on 「投标」), so a title overlap must reach five.
  On a tie the longer paragraph wins: a heading repeats the label, the body states the
  fact.
- Reading an empty pack is refused rather than grading every bid against nothing.
- 18 tests.
