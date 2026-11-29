# JobRadar project rules

## Scope and architecture

- This is a Python-first standalone application. Keep the current phase narrow
  and implement only the user's requested phase.
- Phases 0–8 are complete. Phase 9 investigates additional Georgian employment
  sources. Live collection requires documented authorization. Do not implement
  desktop UI or a website before its roadmap phase. The optional Tkinter
  desktop phase is complete; the website remains optional future work.
- Put runtime code in `src/jobradar/` and tests in `tests/`. Keep modules small
  and avoid speculative layers or dependencies.
- Read [Project](docs/PROJECT.md), [Architecture](docs/ARCHITECTURE.md),
  [Decisions](docs/DECISIONS.md), [Database](docs/DATABASE.md), and the relevant
  [source notes](docs/sources/) before changing those areas.

## Skills and project knowledge

- Use the relevant project-local skill from `.agents/skills/` for Python
  architecture, typing, tests, style, async/resource handling, Pydantic,
  Playwright, Neon, or GitHub Actions. See [SKILLS.md](docs/SKILLS.md).
- If skill advice conflicts with these rules or the user's request, follow the
  project rules and user request. In particular, use only system-installed
  Python; never install or download a uv-managed Python interpreter.
- Keep durable project knowledge in concise, reviewed Markdown under `docs/`.
  Maintain relationships among decisions, source adapters, schemas, features,
  known issues, verification, and next tasks. Update `PROGRESS.md` as work is
  completed; do not store secrets or unverified assumptions as facts.
- Keep `.env` local and ignored. `.env.example` may contain safe defaults and
  placeholders only; never store credentials in either committed files or logs.

## Python and Windows environment

- Target the official system-installed Python 3.13. Do not install or select a
  uv-managed Python interpreter, and do not repeatedly recreate a working
  environment.
- Use uv for Python dependency management; do not use pip as a workaround if uv
  is blocked. Keep dependency-free foundation code in the standard library
  where it meets the requested scope.
- Keep runtime dependencies empty until a phase needs one. Add development
  tools through uv's project dependency groups and keep `uv.lock` in sync.
- Windows Smart App Control is enabled and must remain enabled. Do not disable
  it or modify Windows security policies.
- Generated console-script executables may be blocked by Windows Application
  Control with OS error 4551. Prefer module execution where supported:

  ```powershell
  uv run python -m jobradar
  uv run python -m pytest
  uv run python -m ruff check .
  uv run python -m pyright
  ```

- Use `python -m playwright` and `python -m alembic` where those packages
  support module execution. Module execution does not guarantee native
  dependencies will be allowed by Windows Application Control. If a native
  executable is blocked, report the exact executable and OS error.

## Code quality and safety

- Use type annotations on public APIs; keep Ruff, Pyright, and pytest clean.
- Do not claim a test or command passed unless it was actually run. Report
  blocked checks with the exact reason.
- Handle async cancellation, timeouts, retries, and cleanup deliberately.
  Close HTTP clients, browser contexts, database sessions, and files reliably.
- Validate untrusted inputs at boundaries. Keep secrets out of source,
  documentation, logs, command output, and version control; use environment
  configuration or a secret manager.
- Support Georgian and English text without lossy transliteration. Preserve
  source values alongside normalized values where appropriate.
- Do not invent Jobs.ge selectors or assume historical behavior still holds.

## Data sources and scraping

- Investigate source policies and authorization before systematic collection.
  Respect applicable terms, robots guidance, rate limits, and access controls.
- Never use browser automation to evade a denial, CAPTCHA, authentication wall,
  or other access restriction. A browser rendering a page does not itself
  establish permission to collect it.
- Use HTTPX for ordinary HTTP and Playwright only when browser rendering is
  required and permitted. Keep extraction rules inside source-specific
  adapters; generic orchestration must not contain Jobs.ge selectors.
- Prefer conservative request rates, bounded retries and timeouts, clear
  cancellation, and reliable resource cleanup.
- Never perform live scraping during a documentation-only phase.

## Database direction

- The planned persistence layer uses SQLAlchemy 2 behind provider-independent
  application services, with SQLite as the explicit local default and Neon
  PostgreSQL as an explicitly configured provider.
- Never silently fall back to SQLite after PostgreSQL fails. Never hardcode
  credentials. Alembic is the single migration owner.
- Do not create models, migrations, connect to Neon, or provision cloud
  resources before the user requests the corresponding phase.
