# Product-Principle 参考臂（Neuma-Agent-first）

本实验不自建评估量表。正式对照使用 Neumina 主仓的 **513 题 product-principle** 题库与共享 Judge；本仓只负责生成可注入的执行结果。

## 角色分工

| 角色      | 系统                          | 产出                                            |
| --------- | ----------------------------- | ----------------------------------------------- |
| baseline  | Neumina staging（专家架构）   | Trace + 回答 + Judge                            |
| reference | Neuma-Agent-first（单营养师） | 回答 only（`traceStatus: missing`）+ 同一 Judge |

可横比：同 SP 题号、同 Judge、PASS/FAIL、veto、8 维语义分。  
不可横比：EvaluationTrace、fixture 播种、RAG/商品链路、`eval:optimize` 自动晋级（要求同 Neumina `codeSha`）。

图片题（`imageFixtures`）在本仓 MVP 记为 `INCONCLUSIVE`，不调用模型。

## 前置条件

1. 本仓 API 已启动：`pnpm dev:api`（默认 `http://localhost:8787`）
2. `.env` 已配置远程模型密钥（如 `OPENROUTER_API_KEY`）
3. 本机可访问 Neumina 题库路径（默认 `../Neumina-Agent/...`，可用 `NEUMINA_AGENT_ROOT` 覆盖）

## 1. 跑参考臂（默认 48 题 gate-pack）

```bash
# 干跑：校验题号集合、caseDef 身份、多轮 conversationId，不调用模型
pnpm eval:sp-reference:dry -- --out-dir data/sp-reference/dry-canary

# 真实执行
pnpm eval:sp-reference -- \
  --model-id gpt-5.6-sol \
  --prompt-mode full \
  --out-dir data/sp-reference/run-1
```

常用参数：

- `--case-file` / `--gate-pack`：覆盖默认 Neumina 路径
- `--no-gate-pack`：跑完整 513（成本高）
- `--question-ids SP-001,SP-140`：显式子集
- `--limit` / `--offset` / `--concurrency`
- `--dry-run`：不调 API

输出目录：

- `execution-results.jsonl` — 与主仓 `ProductPrincipleExecutionResult` 对齐
- `run-context.json` — `catalogVersion` / `selectedQuestionCount` 与主仓校验对齐；`runtimeConfigDigest` 形如 `neuma-agent-first:full:<model>:<promptVersion>:<hash>`
- `manifest.json` — 本仓摘要

`caseDef` 必须原样来自题库 JSONL，禁止改写后再给主仓做 judge-only。

## 2. 主仓 Judge-only 回放

在 **Neumina-Agent** 仓库：

```bash
pnpm eval:product-loop -- --suite product-principle \
  --case-file docs/testing/basecases/staging-product-principle-v1.jsonl \
  --gate-pack docs/testing/basecases/staging-product-principle-gate-pack-v1.json \
  --execution-results-file <First>/data/sp-reference/run-1/execution-results.jsonl \
  --source-run-context-file <First>/data/sp-reference/run-1/run-context.json \
  --evidence-role baseline \
  --out-dir output/product-principle-eval/first-reference-judged
```

要求：

- `--case-file` 与生成参考臂时使用的题库文件一致（`catalogVersion` 由全文件字节哈希得出）
- `--gate-pack` / 选题集合与参考臂 `selectedQuestionCount` 一致
- `execution-results.jsonl` 内 `caseDef` 与当前题库逐题 `JSON.stringify` 相等

## 3. 与 staging baseline 对照

按 `questionId` 对齐两边的 `results.jsonl` / `evaluation-report.md`：

1. 先看 veto / 安全失败
2. 再看 PASS→FAIL 或 FAIL→PASS 翻转
3. 再看 8 维分数差

`evidenceRole` 仍使用主仓闭集 `baseline`；用 `run-context.apiBaseUrl` 与 `runtimeConfigDigest` 前缀 `neuma-agent-first:` 区分参考臂。  
**不要**把参考臂产物送进 `pnpm eval:optimize` 晋级流水线。

## 解读边界

- 参考臂缺 Trace，失败不能归因到检索/编译/路由等链路阶段
- `full` 是主对照；`bare` 仅作附加消融
- 参考臂不劣于专家架构，只能说明「单提示词 + 显式上下文」在这些语义题上可竞争，不能单独证明可删除记忆治理、证据检索、确定性计算或方案生命周期
- 探索性 A/B（本仓「对比实验」页）不等于正式 SP 对照

## 映射说明

`injectedContext` → `NutritionContext` 由 `scripts/lib/sp-context-mapper.ts` 完成：

- profile 确认值写入对应字段；`unknown`/空值保持空，由 prompt compiler 标 unknown
- `mustConsume` 写入 `confirmedMemories`（前缀 `评测必消费：`），避免静默丢失
- `mustNotConsumeAsFact` 写入 `revokedFacts`（前缀 `勿采信为事实：`）
- 未识别的 profile 键会以「未映射画像字段」行保留
