"""Source-independent vacancy domain rules."""

from jobradar.domain.classification import (
    ITSpecialty,
    JobCategory,
    VacancyClassification,
    classify_vacancy,
)
from jobradar.domain.deduplication import build_duplicate_key
from jobradar.domain.normalization import normalize_title, title_key

__all__ = [
    "ITSpecialty",
    "JobCategory",
    "VacancyClassification",
    "build_duplicate_key",
    "classify_vacancy",
    "normalize_title",
    "title_key",
]
