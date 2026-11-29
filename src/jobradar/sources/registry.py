"""Registry of enabled, offline-capable source adapters."""

from jobradar.sources.base import SourceAdapter
from jobradar.sources.findjobs_ge.adapter import FindJobsGeAdapter
from jobradar.sources.jobs_ge.adapter import JobsGeAdapter

_SOURCE_ADAPTERS: dict[str, SourceAdapter] = {
    "findjobs_ge": FindJobsGeAdapter(),
    "jobs_ge": JobsGeAdapter(),
}


def available_sources() -> tuple[str, ...]:
    """Return source names that have an enabled parser adapter."""
    return tuple(sorted(_SOURCE_ADAPTERS))


def get_source_adapter(name: str) -> SourceAdapter:
    """Return the named adapter or raise a clear unsupported-source error."""
    try:
        return _SOURCE_ADAPTERS[name]
    except KeyError as error:
        raise ValueError(
            f"No offline parser is registered for source {name!r}."
        ) from error
