# dsh-bid-health-check

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

Read a `RequirementsPack` and a bid `.docx` file to locate likely responses, weak matches, unlocated items, and pack-blocked clauses via deterministic lexical matching.

![dsh-bid-health-check tool card](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## Overview

`dsh-bid-health-check` is a local, read-only DeepSeek Harness (DSH) plugin for bid authors and proposal reviewers. It compares a `RequirementsPack` (produced by `dsh-tender-requirements`) against paragraphs extracted from a bid `.docx` via `dsh-table-ingest`, categorizing each requirement into `responded`, `weak`, `not-located`, or `blockedByPack` while explicitly distinguishing "not located" from "missing."

## Quick Start

### 1. Install the plugin

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### Try this first after install

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

*(Bundled sample: `samples/quickstart/input/bid-sample.docx`)*


### 2. Run with the bundled sample

Ask DeepSeek Harness in chat:

> Run bid response localization on the bundled sample and report how many requirements were located, weak, or not located.

Or run the bundled verification script:

```bash
node samples/quickstart/run.mjs --check
```

The plugin reads `samples/quickstart/input/bid-sample.docx` and `samples/quickstart/input/pack.json`, reporting counts across `responded`, `weak`, `not-located`, and `blockedByPack`.

![dsh-bid-health-check quickstart example](docs/assets/quickstart.png)

## Core Capabilities

- **Three lexical states + pack-blocked pass-through**: Groups requirements into `responded`, `weak`, and `not-located`, while forwarding unresolved Queue-C tender clauses as `blockedByPack` without penalizing the bidder.
- **Guarded lexical thresholds**: Requires a ≥ 5-character longest common substring between title and bid paragraph (preferring longer paragraphs on ties); falls back to requirement `quote` (< 4 chars, capped at `weak` on ≥ 6 chars), and caps short headings (≤ 12 chars without punctuation) and `reject-clause` items at `weak`.
- **Honest "not-located" reporting**: Separates `not-located` items and clearly states that responses may reside in tables, attachments, scans, or alternate phrasing.
- **Empty-pack guard**: Rejects empty `items` lists outright rather than reporting a false clean pass.

## How It Works

Running purely offline with zero network or LLM calls, the plugin reads `.docx` paragraphs via `dsh-table-ingest`, scores each requirement by longest common substring, applies capping rules, and outputs paragraph indices, 200-character excerpts, and overlap lengths.

![dsh-bid-health-check workflow](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## Commands, Tools & UI

| Tool | Risk Level | Purpose |
|---|---|---|
| `bid_health_check` | R0 (Read-only) | Compares a `RequirementsPack` (`pack`) against a bid `.docx` (`file`) and returns a three-state localization report |

See [docs/configuration.md](docs/configuration.md) for matching thresholds, state definitions, and config keys.

## Configuration

`timeoutMs` (default `120000` ms) is the sole runtime configuration key in `cordis.patch.yml`. The bundled `rules/bid-health-check.yaml` (`rules: []`) is resolved internally. Full details are in [docs/configuration.md](docs/configuration.md).

## Security Boundaries, Permissions & Known Limitations

- **Read-only & offline**: Reads only the caller-provided `pack` and `file` paths; performs no directory scanning, disk writes, network calls, or model invocations.
- **Pointers, not compliance rulings**: `responded` points to candidate paragraphs and `not-located` does not mean unwritten; human reviewers remain responsible for substantive verification.
- **Paragraph-only scope**: Reads `.docx` body paragraphs via `dsh-table-ingest` and does not inspect embedded tables or scanned images in this version.
- **Confidentiality notice**: Output reports include 200-character excerpts of matched bid paragraphs—handle reports at the same confidentiality level as the bid document.

## Compatibility

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (adapted for `0.4.1-alpha.1` PTC default mode) · Node.js `^24.22.3 || >=26.13.1` · Offline read-only lexical matcher
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **5,422** (2026-10-23 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-10-23:2026-12-21/dsh-bid-health-check); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

## Extensions & Advanced Usage

- Pair directly with [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) to generate `RequirementsPack` files before scanning draft bids.
- Increase `timeoutMs` (e.g., `180000`) in `cordis.patch.yml` for very large multi-hundred-page bid documents.

## FAQ

**Q: Does `not-located` mean a requirement is missing from the bid?**
A: No. It only means no matching body paragraph met the lexical threshold; the response may be in a table, attachment, scan, or worded differently.

**Q: Why are disqualification clauses (`reject-clause`) capped at `weak`?**
A: Disqualification clauses are conditions to satisfy rather than prompts to echo verbatim, so they are always capped at `weak` for human sign-off.

**Q: Are bid files ever uploaded externally?**
A: No. All matching runs locally with zero network activity.

## Ecosystem & Interoperability

- Consumes `RequirementsPack` outputs from [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) and uses [dsh-table-ingest](https://github.com/PerryLink/dsh-table-ingest) for `.docx` paragraph extraction.
- Browse all 99 PerryLink DSH plugins in [docs/family.md](docs/family.md).

## Development & License

```bash
pnpm install
pnpm run check
```

`pnpm run check` executes `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`.

Licensed under [Apache-2.0](LICENSE).

<!-- automd:footer -->
