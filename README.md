# JobRadar

JobRadar is a standalone Python application for tracking job opportunities. It is
currently at the foundation stage; integrations and user interfaces are planned
for later phases.

## Requirements

- Windows with the official system-installed Python 3.13
- [uv](https://docs.astral.sh/uv/)

Windows Smart App Control must remain enabled. Use module execution for the
application and development tools because generated console-script executables
may be blocked by Windows Application Control (OS error 4551).

## Run

```powershell
uv run python -m jobradar
```

## Development

```powershell
uv sync --group dev
uv run python -m pytest
uv run python -m ruff check .
uv run python -m pyright
```

See [Progress](docs/PROGRESS.md) and [Roadmap](docs/ROADMAP.md).
