# Neuma Agent First

一个隔离的单营养师实验，用来测量单个模型在静态营养师提示词与显式运行时上下文下的表现。

## 当前状态

仓库处于早期脚手架阶段。服务端已经包含模型注册、提示词编译、请求编排和可选运行日志；版本化营养师提示词已纳入仓库，浏览器端目前仍是 Vite 起始界面，正式实验界面尚待补齐。

## 边界

- 不接入 Neumina Host、专家路由、综合管线、生产 RAG、商品目录或用户数据库。
- Provider API key 只存在于本地服务端环境变量中，不进入浏览器。
- `bare` 模式不包含系统提示词或运行时上下文。
- `full` 模式使用同一份静态提示词和确定性的运行时上下文封装。

## 本地运行

```bash
pnpm install
cp .env.example .env
pnpm dev
```

在启动远程模型前，需要在 `.env` 中配置所选模型对应的 API key。模型目标定义在 `config/models.json`；本地覆盖文件 `config/models.local.json` 不会提交。

## 校验

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
pnpm build
```

## 本地数据

当 `SAVE_RUNS=true` 时，服务端可把实验记录写入 `data/*.jsonl`。这些文件与 `.env` 都已被 Git 忽略。
