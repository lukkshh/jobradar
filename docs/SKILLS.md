# Agent skills

Skills below are copied into this repository's Codex-compatible project scope
at `.agents/skills/`. The root-level `skills-lock.json` records upstream
repositories, commits, paths, and content hashes. No skills were installed
globally. Install/update tooling was used only to manage agent skills; no Node
or browser package was added to the Python application.

| Installed skill | Repository | Purpose | Use it for |
| --- | --- | --- | --- |
| `async-python-patterns` | [wshobson/agents](https://github.com/wshobson/agents) | Asyncio and concurrency patterns | Async transports, cancellation, timeouts, and concurrency |
| `python-code-style` | [wshobson/agents](https://github.com/wshobson/agents) | Python style, Ruff, Pyright, and docs conventions | Python implementation, lint/type-check configuration, and code review |
| `python-error-handling` | [wshobson/agents](https://github.com/wshobson/agents) | Input validation, error types, partial failures | CLI validation, source failures, and robust batch collection |
| `python-packaging` | [wshobson/agents](https://github.com/wshobson/agents) | `pyproject.toml`, src layout, package/CLI entry points | Packaging or module-entry-point changes |
| `python-project-structure` | [wshobson/agents](https://github.com/wshobson/agents) | Python package boundaries and module layout | Architecture and code organization |
| `python-resource-management` | [wshobson/agents](https://github.com/wshobson/agents) | Context managers and reliable cleanup | HTTP, browser, file, and database resource lifecycles |
| `python-testing-patterns` | [wshobson/agents](https://github.com/wshobson/agents) | pytest fixtures, mocking, test design | Adding or diagnosing Python tests |
| `python-type-safety` | [wshobson/agents](https://github.com/wshobson/agents) | Python typing and Pyright | Public API typing and type-checker configuration |
| `pydantic` | [pydantic/skills](https://github.com/pydantic/skills) | Pydantic validation and serialization | External vacancy data models and settings that need runtime validation |
| `playwright` | [openai/skills](https://github.com/openai/skills) | Playwright CLI browser operation | Manual browser inspection when explicitly needed and permitted; it is CLI-oriented, not the design authority for the Python Playwright library |
| `neon` | [neondatabase/agent-skills](https://github.com/neondatabase/agent-skills) | Official Neon product overview and skill routing | Neon planning and choosing an official Neon workflow |
| `neon-postgres` | [neondatabase/agent-skills](https://github.com/neondatabase/agent-skills) | PostgreSQL connections/pooling, schema, branching, migrations, and operations | Neon/PostgreSQL work; consult current Neon docs before acting |
| `github-actions-templates` | [wshobson/agents](https://github.com/wshobson/agents) | GitHub Actions workflow patterns | Phase 8 automation; adapt examples to Python, uv, and least privilege |
| `agent-memory` | [terminalskills/skills](https://github.com/terminalskills/skills) | Persistent agent context strategies | Maintain project knowledge; use the Markdown strategy only, with no memory runtime or added application dependency |

The official Neon repository documents `neon-postgres` as covering database
connections, pooling, branching, schema, and migrations. Separate older branch
and egress skill names were not installed because that guidance is now part of
`neon-postgres`.

## Search and installation notes

- Reviewed skill metadata and `SKILL.md` instructions before installation.
- PowerShell's `npx.ps1` shim was blocked by the local script execution policy;
  using the installed `npx.cmd` worked. No policy or security setting was
  changed.
- Skills were installed with `npx skills` into the project Codex scope and
  copied rather than symlinked. The Skills CLI reported low risk for the
  retained selections, except Playwright which it rated medium; its wrapper was
  inspected and only invokes `npx --package @playwright/cli playwright-cli`.
  The wrapper is not run in this project phase.
- `uv-package-manager` was initially selected but is **not retained**: the
  Skills CLI rated it high risk, and its interpreter installation guidance
  conflicts with this project's system-Python-only Windows rule. Use the
  project rules instead. Its lock entry and copied directory are removed.
- No focused, maintained skills with suitable provenance were selected for
  HTTPX, BeautifulSoup/lxml extraction, Typer/Rich, SQLAlchemy/Alembic/SQLite, or
  secret management. The available search hits were low-adoption, tied to
  unrelated products, or too narrow; use official upstream documentation when
  those phases begin.
- No installation failed. No skill requires or provisions a Neon database.

Skills provide guidance, not authorization. Project rules and the user's
instructions take precedence. Never let a skill trigger scraping, cloud
provisioning, security-setting changes, or installation of application
dependencies outside the requested phase.
