# Progress

## Phase 0 — agent skills, project rules, and architecture

- [x] Discover and install reviewed Codex-compatible project skills.
- [x] Establish project and Windows environment rules in `AGENTS.md`.
- [x] Document project objectives, architecture, database strategy, decisions,
  Jobs.ge history, and roadmap.
- [x] Verify the Python module entry point with the official system Python.

`python -m jobradar` printed `JobRadar is ready.` with `PYTHONPATH=src`. The
project-prescribed `uv run python -m jobradar` could not start because Windows
denied `uv.exe` with “Access is denied”. This is an environment blocker, not a
Python module error.

No scraping, database models, migrations, classification, GUI, web application,
or cloud resource has been implemented or provisioned.
