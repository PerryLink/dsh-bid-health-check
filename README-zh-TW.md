# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

讀取 `RequirementsPack` 與投標文件 `.docx`，按最長公共子字串詞面定位將每條要求歸類為 `responded`、`weak`、`not-located` 或 `blockedByPack`，快速定位漏答與薄弱響應段落。

![dsh-bid-health-check 工具卡片](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## 簡介

`dsh-bid-health-check` 是面向投標專員與標書編製人員的 DeepSeek Harness（DSH）純本地投標響應定位外掛。它接收由 `dsh-tender-requirements` 產生的要求清單（`RequirementsPack`）和投標文件 `.docx`，透過 `dsh-table-ingest` 讀取正文段落並執行確定性詞面重合度量，協助團隊在封標前快速篩查「哪些要求已有響應段落、哪些僅弱匹配、哪些目前段落中定位不到」，並明確區分「定位不到」與「未寫」。

## 快速上手

### 1. 安裝外掛

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. 使用自帶範例試跑

在 DeepSeek Harness 對話中直接輸入：

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

或在本倉庫執行快速驗證腳本：

```bash
node samples/quickstart/run.mjs --check
```

外掛將讀取 `samples/quickstart/input/bid-sample.docx` 與 `samples/quickstart/input/pack.json`，輸出 `responded`、`weak`、`not-located` 與 `blockedByPack` 統計結果。

![dsh-bid-health-check 快速上手範例](docs/assets/quickstart.png)

## 核心能力

- **三態清晰定位 + 阻塞透傳**：將每條要求分為 `responded`（有響應線索）、`weak`（弱匹配需人工確認）、`not-located`（正文段落未定位到），並將採購文件側未解決的 C 佇列條款透傳為 `blockedByPack`，不拿招標側缺失去評判投標人。
- **防誤判詞面門檻**：要求標題與投標段落最長公共子字串 ≥ 5 字計入命中，平手優先較長正文段；標題重合 < 4 字回退到要求原文（`quote`，≥ 6 字封頂 `weak`）；短標題（≤ 12 字無標點）與廢標條款（`reject-clause`）均封頂 `weak`。
- **明確區分「未定位」與「未寫」**：`not-located` 單獨分組並在報告首頁醒目說明內容可能位於表格、附件、掃描頁或採用其他措辭，避免團隊誤刪重寫。
- **空清單保護**：當 `RequirementsPack` 的 `items` 為空時直接報錯拒絕執行，防止將空清單誤讀為全部通過。

## 工作原理

工具純本地唯讀執行，不連網、不呼叫外部模型：呼叫 `dsh-table-ingest` 抽取投標文件 `.docx` 正文段落，與 `RequirementsPack` 每條要求計算最長公共子字串並套用降級與封頂規則，輸出帶段落序號、前 200 字摘錄與重合長度的結構化定位報告。

![dsh-bid-health-check 工作流程圖](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## 命令、工具與介面

| 工具名 | 風險等級 | 作用 |
|---|---|---|
| `bid_health_check` | R0（唯讀） | 讀取 `pack`（JSON/YAML）與 `file`（`.docx`），輸出三態定位與 `blockedByPack` 報告 |

三態判定細則、匹配規則與配置鍵詳見 [docs/configuration.md](docs/configuration.md)。

## 配置

唯一可調配置鍵為 `timeoutMs`（預設 `120000` 毫秒），可在 `cordis.patch.yml` 中覆寫。規則檔固定隨包解析為 `rules/bid-health-check.yaml`（`rules: []`）。完整說明見 [docs/configuration.md](docs/configuration.md)。

## 安全邊界、權限與已知限制

- **純本地唯讀**：僅讀取呼叫方傳入的 `pack` 與 `file` 兩個路徑，不掃描目錄、不寫磁碟、不連網、不呼叫模型。
- **定位結果 ≠ 合規結論**：「有響應」僅給出候選段落指標，「定位不到」不等於「沒寫」，最終是否實質性滿足要求必須由投標審核人員結合原文判斷。
- **正文段落範圍限制**：本版透過 `dsh-table-ingest` 讀取 `.docx` 正文段落，暫不掃描投標文件內嵌表格與掃描圖片頁。
- **報告保密提示**：輸出報告包含命中段落前 200 字摘錄，請依投標文件同等密級保管。

## 相容性

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（已適配 `0.4.1-alpha.1` PTC 預設模式） · Node.js `^24.22.3 || >=26.13.1` · 純本地唯讀詞面定位

## 擴充與進階

- 推薦與上游 `dsh-tender-requirements` 串聯：先由招標文件產生 `RequirementsPack`，再在封標前用 `bid_health_check` 逐條回掃投標文件 `.docx`。
- 針對數百頁大型標書，可在 `cordis.patch.yml` 中適當調高 `timeoutMs`（如 `180000`）。

## FAQ

**Q：「定位不到（`not-located`）」是不是就等於投標文件漏寫了？**
A：不是。對應響應可能寫在投標文件的表格、附件、掃描件中，或使用了不同措辭；報告會將其單獨成組，方便人工定向覆核。

**Q：為什麼廢標條款最高只評到 `weak`？**
A：廢標條款是需要滿足的約束條件而非問答句，投標文件通常不會逐字複述「同意被拒收」，因此刻意封頂 `weak` 以提醒人工核查。

**Q：資料會上傳到外部服務嗎？**
A：不會，純本地字串比較，零網路請求。

## 生態與互通

- **上游協同**：消費 `dsh-tender-requirements` 產出的 `RequirementsPack`，底層借助 `dsh-table-ingest` 讀取 `.docx` 段落。
- 瀏覽全部 PerryLink 外掛請見 [docs/family.md](docs/family.md)。

## 開發與授權條款

```bash
pnpm install
pnpm run check
```

`pnpm run check` 將依序執行 `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`。

本倉庫採用 [Apache-2.0](LICENSE) 授權條款開源。
