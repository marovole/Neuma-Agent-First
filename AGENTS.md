# Neuma Agent First

## Product Boundary

This repository is an isolated single-nutritionist experiment. It must not import or call the
Neumina Host, expert router, expert prompts, synthesis pipeline, production RAG, product catalog,
or user database. The experiment exists to measure what one model can do with one nutritionist
prompt and explicit runtime context.

## Language and Style

- User-facing copy is Simplified Chinese.
- Code, identifiers, comments, commits, and technical logs are English.
- Keep modules small and responsibilities explicit.
- Never expose provider API keys to the browser.

## Architecture

- `src/`: React experiment product.
- `server/`: local API proxy, prompt compiler, provider adapter, and optional run logger.
- `shared/`: browser/server data contracts.
- `scripts/`: Product-Principle reference-arm runner (maps SP cases → `/api/chat` → Neumina-compatible artifacts).
- `prompts/`: versioned static nutritionist prompt.
- `config/`: non-secret model registry.
- `docs/sp-reference-arm.md`: how this experiment plugs into Neumina eval as a reference arm.
- `data/`: ignored local JSONL / reference-arm output.

## Commands

```bash
pnpm install
cp .env.example .env
pnpm dev
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm eval:sp-reference:dry
pnpm eval:sp-reference
```

## Experiment Integrity

- Every answer records prompt version, prompt hash, requested model, response model, latency, and
  token usage when available.
- A prompted result may only resume against the same prompt hash.
- The `bare` mode contains no system prompt or runtime context.
- The `full` mode uses the same static prompt and a deterministic runtime-context envelope.
- Do not interpret a prompt-only win as evidence that memory, governed evidence, deterministic
  calculations, or plan lifecycle state can be deleted.
- Formal comparison with the expert architecture uses Neumina's product-principle suite and Judge
  via the reference-arm artifacts; do not invent a parallel rubric in this repo.
