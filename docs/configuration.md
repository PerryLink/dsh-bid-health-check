# dsh-bid-health-check 配置与匹配机制参考

## 插件配置项（Schemastery `Config`）

在 `cordis.patch.yml` 或宿主配置中覆盖以下字段：

| 键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `timeoutMs` | `number` | `120000` | 工具执行超时预算（毫秒），超时由 DSH 工具层中止 |

规则文件固定随包解析为 `rules/bid-health-check.yaml`（默认 `rules: []`），不作为外部配置键。

## 工具与输入参数

| 工具 | 风险等级 | 核心参数 | 说明 |
|---|---|---|---|
| `bid_health_check` | R0（只读） | `pack`（`RequirementsPack` JSON 或含 `items` 的 YAML）、`file`（投标文件 `.docx`） | 逐条将要求清单与投标文件段落做词面重合定位，输出 `responded`、`weak`、`not-located` 与 `blockedByPack` 分组报告 |

## 三种状态与匹配规则

| 状态 / 分组 | 判定逻辑 | 审阅提示 |
|---|---|---|
| `responded` | 要求标题与投标正文段落最长公共子串 ≥ 5 字（平局取更长段），且非短标题、非废标条款 | 仅表示存在词面响应段落，是否实质满足需人工复核 |
| `weak` | 标题重合 < 4 字回退到原文 `quote` 匹配（≥ 6 字封顶 `weak`）；或仅命中 ≤ 12 字无句读短标题；或属于 `reject-clause` 废标条款 | 需人工查看命中段落确认响应深度 |
| `not-located` | 未在 `.docx` 正文段落中定位到满足阈值的匹配 | 不等于“未写”；内容可能位于表格、附件、扫描页或采用其他措辞 |
| `blockedByPack` | 来自 `RequirementsPack` 中 C 队列（采购文件侧未能可信抽取）的要求 | 旁路透传，不用于评判投标人 |

- 当 `pack` 中的 `items` 为空时，工具直接报错拒绝执行，避免将空清单误读为“全部通过”。
- 本版通过 `dsh-table-ingest` 读取 `.docx` 段落，暂不扫描投标文件内嵌表格。
