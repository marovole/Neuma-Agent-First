# Architecture Mirror

```text
Neuma-Agent-first/
├── pnpm-lock.yaml          # Reproducible dependency graph
├── pnpm-workspace.yaml     # Build-script allowlist and workspace policy
├── vitest.config.ts        # Test discovery excludes generated artifacts
├── src/                    # User chat and blinded comparison interface
│   ├── components/         # Context, chat, comparison, and metadata views
│   ├── hooks/              # Browser persistence and responsive behavior
│   ├── lib/                # API client, defaults, and export helpers
│   └── styles/             # Shell, chat, comparison, and responsive styles
├── server/                 # Secret-owning local experiment API
│   ├── index.ts            # HTTP entrypoint and static production serving
│   ├── chat-service.ts     # Provider request orchestration
│   ├── model-registry.ts   # Non-secret model configuration loader
│   ├── prompt-compiler.ts  # Static prompt plus deterministic context envelope
│   ├── run-log.ts          # Optional append-only local experiment log
│   └── tests/              # Request, credential, and prompt determinism tests
├── shared/                 # Browser/server contracts
├── prompts/                # Versioned single-nutritionist prompt
├── config/                 # Editable model targets without credentials
├── scripts/                # SP reference-arm runner for Neumina product-principle eval
├── docs/sp-reference-arm.md
└── data/                   # Ignored local JSONL / reference-arm output
```

## Decisions

- One public nutritionist and one model call own every answer.
- Runtime context is explicit input, not hidden memory or a second agent.
- Provider adapters are OpenAI-compatible and server-side only.
- Browser local storage is the default session store; server logging is opt-in.
- Prompt-only, full-context, and blinded comparison modes share one transport.
- The UI uses an organic paper-and-ink design to separate the calm user experience from the
  precise experiment metadata.
- Formal eval is not hosted here: this repo emits Neumina-compatible
  `execution-results.jsonl` as a reference arm and reuses the shared Judge.

## Change Log

- 2026-07-24: Added Product-Principle reference-arm runner and SP context mapper.
- 2026-07-16: Replaced the Vite starter surface with the production experiment UI and removed unused starter assets.
- 2026-07-16: Added reproducible dependency locking and model credential-boundary tests.
- 2026-07-16: Initialized the isolated single-nutritionist experiment product.
