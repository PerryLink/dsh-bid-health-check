# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

`RequirementsPack` と入札書 `.docx` を読み込み、最長共通部分文字列に基づく決定論的な字面照合で各要件を `responded`、`weak`、`not-located`、`blockedByPack` に分類し、回答漏れや弱い記述箇所を素早く特定します。

![dsh-bid-health-check ツールカード](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## 概要

`dsh-bid-health-check` は入札担当者および提案書レビュー担当者向けの DeepSeek Harness（DSH）ローカル読み取り専用プラグインです。`dsh-tender-requirements` が出力した `RequirementsPack` と、`dsh-table-ingest` 経由で抽出した入札書 `.docx` の本文段落を照合し、「未特定（`not-located`）」と「未記載」を明確に区別しながら全要件を分類します。

## クイックスタート

### 1. プラグインをインストール

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. 同梱サンプルで試す

DeepSeek Harness のチャットで次のように入力します：

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

または同梱の検証スクリプトを実行します：

```bash
node samples/quickstart/run.mjs --check
```

`samples/quickstart/input/bid-sample.docx` と `samples/quickstart/input/pack.json` を読み込み、`responded`、`weak`、`not-located`、`blockedByPack` の件数を出力します。

![dsh-bid-health-check クイックスタート例](docs/assets/quickstart.png)

## 主な機能

- **3 状態分類＋パック起因ブロックの透過**：各要件を `responded`、`weak`、`not-located` に分類し、入札説明書側の未解決 Queue-C 条項は入札者に不利にならないよう `blockedByPack` として透過します。
- **誤判定を防ぐ字面しきい値**：要件タイトルと本文段落の最長共通部分文字列が 5 文字以上でヒット（同点は長い段落を優先）。4 文字未満は要件原文 `quote` にフォールバック（6 文字以上で `weak` 上限）。短見出し（句読点なし 12 文字以下）および失格条項（`reject-clause`）も `weak` 上限とします。
- **誠実な `not-located` 報告**：未特定項目を独立グループ化し、表・添付資料・スキャン画像・別表現に存在する可能性を明示します。
- **空パック保護**：`items` が空の `RequirementsPack` は偽の合格を出さず即座にエラーで拒否します。

## 仕組み

ネットワーク通信や LLM 呼び出しを一切行わずオフラインで動作し、`dsh-table-ingest` で抽出した `.docx` 段落に対し最長共通部分文字列を計算・上限ルールを適用して、段落番号・先頭 200 文字抜粋・一致長を含むレポートを返します。

![dsh-bid-health-check ワークフロー](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## コマンド・ツール・UI

| ツール名 | リスクレベル | 用途 |
|---|---|---|
| `bid_health_check` | R0（読み取り専用） | `RequirementsPack`（`pack`）と入札書 `.docx`（`file`）を比較し 3 状態定位レポートを返却 |

しきい値・状態定義・設定キーの詳細は [docs/configuration.md](docs/configuration.md) を参照してください。

## 設定

`cordis.patch.yml` で調整可能な唯一の実行時設定キーは `timeoutMs`（既定 `120000` ミリ秒）です。同梱の `rules/bid-health-check.yaml`（`rules: []`）は内部解決されます。詳細は [docs/configuration.md](docs/configuration.md) をご覧ください。

## セキュリティ境界・権限・既知の制限

- **完全ローカル・読み取り専用**：指定された `pack` と `file` のみを読み取り、ディレクトリ走査・書き込み・外部通信は行いません。
- **ポインタであり適合判定ではない**：`responded` は候補段落の提示、`not-located` は未記載の断定ではありません。実質的な適合判断は担当者が原文で行ってください。
- **本文段落のみ対象**：本版は `dsh-table-ingest` で `.docx` の本文段落を読み取るため、埋め込み表やスキャン画像ページは走査対象外です。
- **機密保持の注意**：レポートには一致段落の先頭 200 文字抜粋が含まれるため、入札書と同等の機密区分で管理してください。

## 互換性

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.1` PTC 既定モード対応） · Node.js `^24.22.3 || >=26.13.1` · オフライン読み取り専用字面照合

## 拡張と応用

- `dsh-tender-requirements` で `RequirementsPack` を生成し、提出前に `bid_health_check` で入札書 `.docx` を一括スキャンする連携を推奨します。
- 数百ページ規模の大型入札書では `cordis.patch.yml` の `timeoutMs` を増やしてください（例：`180000`）。

## FAQ

**Q：`not-located` は入札書に書き漏らしたことを意味しますか？**
A：いいえ。本文段落のしきい値に一致しなかっただけで、表・添付資料・スキャンページ・別表現に記載されている可能性があります。

**Q：失格条項（`reject-clause`）が常に `weak` 上限なのはなぜですか？**
A：失格条項は遵守すべき制約であり逐語復唱するものではないため、人間による確認を促す目的で `weak` を上限としています。

**Q：入札ファイルは外部に送信されますか？**
A：いいえ。完全ローカルの文字列比較で、ネットワーク通信は一切ありません。

## エコシステムと相互運用

- `dsh-tender-requirements` の `RequirementsPack` を消費し、`.docx` 段落抽出に `dsh-table-ingest` を利用します。
- PerryLink プラグイン一覧は [docs/family.md](docs/family.md) を参照してください。

## 開発とライセンス

```bash
pnpm install
pnpm run check
```

`pnpm run check` は `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile` を実行します。

[Apache-2.0](LICENSE) ライセンスの下で公開されています。
