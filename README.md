# Neuma Agent First

一个与灵知AI主仓库完全隔离的“单营养师 AI”实验产品。它用一份版本化系统提示词、一份显式用户画像和一次模型调用，验证两件事：

1. 哪个 LLM 最适合承担灵知AI的单营养师角色。
2. 单提示词方案能覆盖现有复杂专家架构的哪些能力，哪些仍需要记忆、证据治理、确定性计算或方案生命周期等系统能力。

## 已实现

- 用户对话：以真实产品形态连续聊天，画像与会话默认只保存在浏览器。
- 运行时画像：目标、身体、饮食、补充剂、风险、时空、家庭、职业、方案状态、确认记忆和撤回事实。
- 完整提示词：覆盖事实纪律、营养深度、生活方式宽度、执行诊断、补充剂安全、方案生命周期和医疗边界。
- 对比实验：同一画像、同一问题并行运行 A/B，支持不同模型或“完整提示词 vs 裸模型”。
- 盲测与评分：结果区可隐藏模型身份，记录五星评分和 A/B 偏好。
- 可复现元数据：记录模型、提示词版本、模板哈希、完整提示词哈希、延迟和 token 使用量。
- 开放模型注册：默认通过 OpenRouter 覆盖多家模型，也可配置任意 OpenAI-compatible API 或本地模型。
- 隐私默认值：API key 只在本地服务端；服务端实验日志默认关闭。

## 快速开始

环境要求：Node.js 22+、pnpm 11+。

```bash
pnpm install
cp .env.example .env
pnpm dev
```

浏览器打开 `http://localhost:5173`。本地 API 默认监听 `http://localhost:8787`。

远程模型需要在 `.env` 中设置：

```dotenv
OPENROUTER_API_KEY=your-key
```

如果只测试本地 OpenAI-compatible 服务，可以复制模型配置并把 `baseUrl` 指向本地地址；本地地址不强制 API key。

## 模型配置

默认模型目标位于 `config/models.json`。其中模型 ID 在 2026-07-16 依据 OpenRouter 模型注册表核验，模型市场变化后应重新核对，而不是假定名称长期有效。

不要直接把私有地址或敏感配置提交到默认文件。使用不会被 Git 跟踪的本地覆盖文件：

```bash
cp config/models.json config/models.local.json
```

每个目标的格式：

```json
{
  "id": "provider-model",
  "label": "Provider Model",
  "provider": "OpenRouter",
  "baseUrl": "https://openrouter.ai/api/v1",
  "model": "provider/model-id",
  "apiKeyEnv": "OPENROUTER_API_KEY",
  "reasoningStyle": "openrouter",
  "reasoningEffort": "medium",
  "supportsTemperature": true,
  "maxTokens": 5000
}
```

`reasoningStyle` 支持：

- `openrouter`：发送 OpenRouter `reasoning` 对象。
- `openai`：发送 `reasoning_effort`。
- `none`：不发送推理参数。

部分新模型不接受 `temperature`；此时把 `supportsTemperature` 设为 `false`，避免不同 API 的参数能力污染模型质量对比。

## 提示词与上下文

静态提示词是 `prompts/single-nutritionist-v1.txt`，版本由 `server/prompt-compiler.ts` 管理。

`full` 模式按以下结构发送：

```text
static system prompt

<runtime_context>
deterministic JSON context envelope
</runtime_context>
```

上下文字段显式标注 `known`、`derived` 或 `unknown`。被撤回事实单独传入，提示词禁止复用。相同提示词和相同画像会产生相同 SHA-256 哈希。

`bare` 模式不发送任何系统提示词，也不发送画像。这是裸模型控制组，不是另一个“简化提示词”。

## 推荐实验顺序

先固定测试场景和画像，不要一边测模型一边改提示词。

1. 同一模型：`full` 对比 `bare`，测量提示词本身的增益（本仓「对比实验」页，探索用）。
2. 不同模型：两边都使用 `full`，测量模型差异。
3. 关闭结果区模型身份，先独立评分，再揭盲。
4. 每个关键场景重复运行，避免用一次随机结果下结论。
5. **正式对照**：用本仓参考臂跑 Neumina product-principle 题库（默认 48 题 gate-pack），再在主仓做同一 Judge 的 judge-only 回放，与 staging 专家架构同题对比。详见 [docs/sp-reference-arm.md](docs/sp-reference-arm.md)。
6. 没有与专家架构的同题、同 Judge 对照，不能得出“专家架构可以删除”的结论。

### 参考臂（纳入主评估）

本仓不自建评估量表。正式结论走 Neumina 主评估：

```bash
pnpm dev:api
pnpm eval:sp-reference:dry -- --out-dir data/sp-reference/dry-canary
pnpm eval:sp-reference -- --model-id gpt-5.6-sol --out-dir data/sp-reference/run-1
```

默认读取 `../Neumina-Agent/docs/testing/basecases/`（可用 `NEUMINA_AGENT_ROOT` 覆盖）。产出 `execution-results.jsonl` + `run-context.json` 后，在主仓用 `--execution-results-file` 做 judge-only。图片题记为 `INCONCLUSIVE`；参考臂无 Trace，仅语义分可横比。

## 数据与隐私

- 浏览器使用 `localStorage` 保存当前画像和会话。
- 服务端不会把 API key 返回浏览器。
- `SAVE_RUNS=false` 时，不写服务端实验记录。
- `SAVE_RUNS=true` 时，完整上下文、问题和回答会追加到 `data/runs.jsonl`，请只使用合成测试数据。
- `.env`、`config/models.local.json` 和 `data/*.jsonl` 已被 Git 忽略。

## 质量校验

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
pnpm build
```

生产式本地运行：

```bash
pnpm build
pnpm start
```

打开 `http://localhost:8787`。

## 重要边界

这个实验刻意不接入 Neumina Host、专家路由、生产 RAG、商品目录、用户数据库和现有提示词。因此它能测量“单模型 + 单提示词 + 显式上下文”的上限，但不能单独证明复杂架构是否应被删除。

提示词可以约束模型如何判断和表达，却不能可靠替代：

- 跨会话事实的持久化、撤回和冲突治理。
- 最新证据、商品成分和地域资源的检索。
- 对营养剂量、叠加总量和相互作用的确定性计算。
- 大规模回归评测、审计、观测和版本迁移。
- 上游模型不可控时仍必须成立的安全策略。

重构决策应来自同一场景集上的证据：如果最优单营养师方案在核心指标上持续不劣于专家架构，再逐层删除没有增益的复杂度。
