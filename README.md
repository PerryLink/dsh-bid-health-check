# dsh-bid-health-check

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

读取 `RequirementsPack` 与投标文件 `.docx`，按最长公共子串词面定位将每条要求归类为 `responded`、`weak`、`not-located` 或 `blockedByPack`，快速定位漏答与薄弱响应段落。

![dsh-bid-health-check 工具卡片](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)


### 装完后第一句试试

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

## 简介

`dsh-bid-health-check` 是面向投标专员与标书编制人员的 DeepSeek Harness（DSH）纯本地投标响应定位插件。它接收由 `dsh-tender-requirements` 生成的要求清单（`RequirementsPack`）和投标文件 `.docx`，通过 `dsh-table-ingest` 读取正文段落并执行确定性词面重合度量，帮助团队在封标前快速筛查“哪些要求已有响应段落、哪些仅弱匹配、哪些当前段落中定位不到”，并明确区分“定位不到”与“未写”。

## 快速上手

### 1. 安装插件

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. 使用自带样例试跑

在 DeepSeek Harness 对话中直接输入：

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

或在本仓库运行快速验证脚本：

```bash
node samples/quickstart/run.mjs --check
```

插件将读取 `samples/quickstart/input/bid-sample.docx` 与 `samples/quickstart/input/pack.json`，输出 `responded`、`weak`、`not-located` 与 `blockedByPack` 统计结果。

![dsh-bid-health-check 快速上手示例](docs/assets/quickstart.png)


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **三态清晰定位 + 阻塞透传**：将每条要求分为 `responded`（有响应线索）、`weak`（弱匹配需人工确认）、`not-located`（正文段落未定位到），并将采购文件侧未解决的 C 队列条款透传为 `blockedByPack`，不拿招标侧缺失去评判投标人。
- **防误判词面阈值**：要求标题与投标段落最长公共子串 ≥ 5 字计入命中，平局优先更长正文段；标题重合 < 4 字回退到要求原文（`quote`，≥ 6 字封顶 `weak`）；短标题（≤ 12 字无句读）与废标条款（`reject-clause`）均封顶 `weak`。
- **明确区分“未定位”与“未写”**：`not-located` 单独分组并在报告首页醒目说明内容可能位于表格、附件、扫描页或采用其他措辞，避免团队误删重写。
- **空清单保护**：当 `RequirementsPack` 的 `items` 为空时直接报错拒绝执行，防止将空清单误读为全部通过。

## 工作原理

工具纯本地只读运行，不联网、不调用外部模型：调用 `dsh-table-ingest` 抽取投标文件 `.docx` 正文段落，与 `RequirementsPack` 每条要求计算最长公共子串并套用降级与封顶规则，输出带段落序号、前 200 字摘录与重合长度的结构化定位报告。

![dsh-bid-health-check 工作流程图](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## 命令、工具与界面

| 工具名 | 风险等级 | 作用 |
|---|---|---|
| `bid_health_check` | R0（只读） | 读取 `pack`（JSON/YAML）与 `file`（`.docx`），输出三态定位与 `blockedByPack` 报告 |

三态判定细则、匹配规则与配置键详见 [docs/configuration.md](docs/configuration.md)。

## 配置

唯一可调配置键为 `timeoutMs`（默认 `120000` 毫秒），可在 `cordis.patch.yml` 中覆盖。规则文件固定随包解析为 `rules/bid-health-check.yaml`（`rules: []`）。完整说明见 [docs/configuration.md](docs/configuration.md)。

## 安全边界、权限与已知限制

- **纯本地只读**：仅读取调用方传入的 `pack` 与 `file` 两个路径，不扫描目录、不写磁盘、不联网、不调用模型。
- **定位结果 ≠ 合规结论**：“有响应”仅给出候选段落指针，“定位不到”不等于“没写”，最终是否实质性满足要求必须由投标审核人员结合原文判断。
- **正文段落范围限制**：本版通过 `dsh-table-ingest` 读取 `.docx` 正文段落，暂不扫描投标文件内嵌表格与扫描图片页。
- **报告保密提示**：输出报告包含命中段落前 200 字摘录，请按投标文件同等密级保管。

## 兼容性

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（已适配 `0.4.1-alpha.1` PTC 默认模式） · Node.js `^24.22.3 || >=26.13.1` · 纯本地只读词面定位
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**5,422**（2026-10-23 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-10-23:2026-12-21/dsh-bid-health-check)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

## 扩展与进阶

- 推荐与上游 [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) 串联：先由招标文件生成 `RequirementsPack`，再在封标前用 `bid_health_check` 逐条回扫投标文件 `.docx`。
- 针对数百页大型标书，可在 `cordis.patch.yml` 中适当调高 `timeoutMs`（如 `180000`）。

## FAQ

**Q：“定位不到（`not-located`）”是不是就等于投标文件漏写了？**
A：不是。对应响应可能写在投标文件的表格、附件、扫描件中，或使用了不同措辞；报告会将其单独成组，方便人工定向复核。

**Q：为什么废标条款最高只评到 `weak`？**
A：废标条款是需要满足的约束条件而非问答句，投标文件通常不会逐字复述“同意被拒收”，因此刻意封顶 `weak` 以提醒人工核查。

**Q：数据会上传到外部服务吗？**
A：不会，纯本地字符串比较，零网络请求。

## 生态与互操作

- **上游协同**：消费 [dsh-tender-requirements](https://github.com/PerryLink/dsh-tender-requirements) 产出的 `RequirementsPack`，底层借助 [dsh-table-ingest](https://github.com/PerryLink/dsh-table-ingest) 读取 `.docx` 段落。
- 浏览全部 99 个 PerryLink 插件请见 [docs/family.md](docs/family.md)。

## 开发与许可证

```bash
pnpm install
pnpm run check
```

`pnpm run check` 将依次执行 `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`。

本仓库采用 [Apache-2.0](LICENSE) 许可证开源。

<!-- automd:footer -->
<!-- /automd:footer -->
