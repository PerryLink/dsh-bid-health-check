# 投标文件体检（`dsh-bid-health-check`）

## 核心价值

将上游 `dsh-tender-requirements` 生成的 `RequirementsPack` 与投标文件 `.docx` 逐条做确定性最长公共子串词面定位，一次输出 `responded`、`weak`、`not-located` 与 `blockedByPack` 分类清单，帮助团队在封标前快速筛查漏答与薄弱响应段落。

## 适用场景

- **封标前响应覆盖率回扫**：把招标要求清单逐条映射回投标文件 `.docx` 正文段落，输出段落序号、前 200 字摘录与重合长度。
- **区分“未定位”与“未写”**：将正文未命中的条目归入 `not-located` 并明确提示可能位于表格、附件、扫描页或改写措辞中，避免误判。
- **招标侧缺失透传**：将招标文件中未解决的 C 队列条款透传为 `blockedByPack`，不把采购文件缺陷算在投标人头上。

## 核心能力与边界

- **防误判词面阈值**：标题最长公共子串 ≥ 5 字计入命中（平局优先更长正文段）；标题重合 < 4 字回退到要求原文 `quote`（≥ 6 字封顶 `weak`）；短标题（≤ 12 字无句读）与废标条款（`reject-clause`）均封顶 `weak`。
- **空清单保护**：`RequirementsPack` 的 `items` 为空时直接报错拒绝，防止误报全部通过。
- **纯本地只读（R0）**：通过 `dsh-table-ingest` 读取 `.docx` 正文段落，不扫描目录、不写磁盘、不联网、不调用模型；暂不扫描内嵌表格与扫描图片页。
- **保密提示**：报告含命中段落前 200 字摘录，请按投标文件同等密级保管。

## 快速试用

安装插件：

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

在 DeepSeek Harness 对话中直接输入：

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

也可在仓库根目录运行 `node samples/quickstart/run.mjs --check`，插件将读取 `samples/quickstart/input/bid-sample.docx` 与 `samples/quickstart/input/pack.json` 输出统计报告。

## 关键配置

唯一运行时配置键为 `timeoutMs`（默认 `120000` 毫秒），可在 `cordis.patch.yml` 中针对大型标书调高（如 `180000`）。详见 `docs/configuration.md`。
