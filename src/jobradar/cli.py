"""Command-line interface for JobRadar."""

import argparse
from collections.abc import Sequence
import sys

from jobradar import __version__
from jobradar.config import ConfigurationError, DatabaseProvider, Settings


def build_parser() -> argparse.ArgumentParser:
    """Create the argument parser for the supported CLI commands."""
    parser = argparse.ArgumentParser(
        prog="jobradar",
        description="Collect and organize Georgian job vacancies.",
    )
    parser.add_argument(
        "--version",
        action="version",
        version=f"%(prog)s {__version__}",
    )

    command_parsers = parser.add_subparsers(dest="command")
    config_parser = command_parsers.add_parser(
        "config",
        help="Inspect application configuration.",
        description="Validate or safely display application configuration.",
    )
    config_commands = config_parser.add_subparsers(dest="config_command", required=True)
    config_commands.add_parser(
        "check",
        help="Validate environment configuration without connecting to a database.",
    )
    config_commands.add_parser(
        "show",
        help="Display non-secret configuration values.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    """Run the CLI and return a process exit code."""
    parser = build_parser()
    arguments = parser.parse_args(argv)

    if arguments.command is None:
        parser.print_help()
        return 0

    if arguments.command == "config":
        return _run_config_command(arguments.config_command)

    parser.error("unknown command")


def _run_config_command(command: str) -> int:
    try:
        settings = Settings.from_environment()
    except ConfigurationError as error:
        print(f"jobradar: configuration error: {error}", file=sys.stderr)
        return 2

    if command == "check":
        print(f"Configuration is valid: DB_PROVIDER={settings.db_provider.value}.")
        print("No database connection was attempted.")
        return 0

    if command == "show":
        _print_safe_settings(settings)
        return 0

    raise AssertionError(f"Unhandled config command: {command}")


def _print_safe_settings(settings: Settings) -> None:
    print(f"DB_PROVIDER={settings.db_provider.value}")
    if settings.db_provider is DatabaseProvider.SQLITE:
        print(f"SQLITE_PATH={settings.sqlite_path}")
        print("DATABASE_URL=<not used for SQLite>")
    else:
        print("DATABASE_URL=<configured; value hidden>")
