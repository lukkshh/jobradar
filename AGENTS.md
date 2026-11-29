# JobRadar project rules

- Keep the application minimal and standalone unless a task explicitly expands
  its scope.
- Do not add scraping, databases, browser automation, desktop UI, or web
  applications during the foundation phase.
- Keep runtime dependencies empty unless an implementation requires one.
- Put application code in `src/jobradar/` and tests in `tests/`.
- Prefer clear, typed Python code and keep Ruff and Pyright checks clean.

## Windows development environment

- Windows Smart App Control is enabled and must remain enabled. Never disable
  or modify Windows security settings.
- Use the official system-installed Python. Do not install or use uv-managed
  Python.
- Generated console-script executables may be blocked by Windows Application
  Control with OS error 4551. Prefer Python module execution where supported.
- Run JobRadar with `uv run python -m jobradar`.
- Run pytest with `uv run python -m pytest`.
- Run Ruff with `uv run python -m ruff`.
- Run Pyright with `uv run python -m pyright`.
