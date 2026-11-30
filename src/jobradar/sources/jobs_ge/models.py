"""Validated vacancy records extracted from Jobs.ge pages."""

from pydantic import BaseModel, ConfigDict


class JobsGeVacancy(BaseModel):
    """A vacancy with source values kept nullable when not displayed."""

    model_config = ConfigDict(extra="forbid")

    source: str = "jobs_ge"
    external_id: str
    title: str
    company_name: str | None = None
    company_url: str | None = None
    vacancy_url: str
    publication_date: str | None = None
    application_deadline: str | None = None
    category: str | None = None
    location: str | None = None
    description: str | None = None
    requirements: str | None = None
    responsibilities: str | None = None
    salary: str | None = None
    employment_type: str | None = None
    application_information: str | None = None
