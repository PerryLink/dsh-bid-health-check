# Bid Health Check (`dsh-bid-health-check`)

## Value Proposition

Match a `RequirementsPack` (from `dsh-tender-requirements`) back to a bid `.docx` document item by item using deterministic longest common substring matching. Get a single-pass breakdown of `responded`, `weak`, `not-located`, and `blockedByPack` items before submission.

## Key Scenarios

- **Pre-submission response localization**: Map tender requirements to `.docx` body paragraphs with paragraph indices, 200-character excerpts, and overlap lengths.
- **Honest "not-located" triage**: Separate `not-located` items and clearly note that responses may sit in tables, attachments, scans, or alternate phrasing.
- **Pack-blocked pass-through**: Forward unresolved Queue-C tender clauses as `blockedByPack` without penalizing the bidder.

## Capabilities & Boundaries

- **Guarded lexical thresholds**: ≥ 5-character LCS between title and bid paragraph (preferring longer paragraphs on ties); fallback to requirement `quote` (< 4 chars, capped at `weak` on ≥ 6 chars); short headings (≤ 12 chars without punctuation) and `reject-clause` items cap at `weak`.
- **Empty-pack guard**: Rejects empty `items` lists outright instead of reporting a false pass.
- **Offline & read-only (R0)**: Reads only the provided `pack` and `file` paths via `dsh-table-ingest`; zero network calls or disk writes; body paragraphs only (excludes embedded tables and scanned images).
- **Confidentiality notice**: Output contains 200-character bid excerpts—store at the same confidentiality level as the bid.

## Quick Trial

Install the plugin:

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

Ask DeepSeek Harness in chat:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

Or run `node samples/quickstart/run.mjs --check` against `samples/quickstart/input/bid-sample.docx` and `samples/quickstart/input/pack.json`.

## Configuration

`timeoutMs` (default `120000` ms) is the sole runtime key in `cordis.patch.yml` (increase e.g. to `180000` for large bids). See `docs/configuration.md` for details.
