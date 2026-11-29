"""Vacancy export serialization."""

import csv
import json
from pathlib import Path

from jobradar.database.models import Vacancy

_EXPORT_FIELDS = (
    "id",
    "source",
    "source_id",
    "source_title",
    "normalized_title",
    "company",
    "location",
    "category",
    "it_specialty",
    "technologies",
    "source_url",
    "discovered_at",
    "last_seen_at",
)


def export_vacancies(
    vacancies: list[Vacancy], output_path: Path, file_format: str
) -> int:
    """Write selected vacancies to JSON or CSV and return the row count."""
    records = [
        {
            field: (
                getattr(vacancy, field).isoformat()
                if field in {"discovered_at", "last_seen_at"}
                else getattr(vacancy, field)
            )
            for field in _EXPORT_FIELDS
        }
        for vacancy in vacancies
    ]
    if file_format == "json":
        output_path.write_text(
            json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    elif file_format == "csv":
        with output_path.open("w", newline="", encoding="utf-8-sig") as file:
            writer = csv.writer(file)
            writer.writerow(_EXPORT_FIELDS)
            for record in records:
                row = [
                    json.dumps(record[field], ensure_ascii=False)
                    if field == "technologies"
                    else record[field]
                    for field in _EXPORT_FIELDS
                ]
                writer.writerow(row)
    else:
        raise ValueError("file_format must be 'json' or 'csv'.")
    return len(records)
