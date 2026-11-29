"""Conservative, explainable vacancy category and technology classification."""

import re
import unicodedata
from dataclasses import dataclass
from enum import StrEnum

from jobradar.domain.normalization import title_key


class JobCategory(StrEnum):
    """Broad job family assigned from explicitly matched title terms."""

    IT = "it"
    SALES = "sales"
    FINANCE = "finance"
    HEALTHCARE = "healthcare"
    EDUCATION = "education"
    ENGINEERING = "engineering"
    MARKETING = "marketing"
    HOSPITALITY = "hospitality"
    OPERATIONS = "operations"
    ADMINISTRATION = "administration"
    OTHER = "other"
    UNKNOWN = "unknown"


class ITSpecialty(StrEnum):
    """Recognized IT role families; None means no specialty was identified."""

    SOFTWARE = "software_development"
    DATA = "data"
    SECURITY = "security"
    INFRASTRUCTURE = "infrastructure"
    QUALITY = "quality_assurance"
    PRODUCT = "product"
    SUPPORT = "it_support"


@dataclass(frozen=True, slots=True)
class VacancyClassification:
    """Classification results with matched terms for review and auditing."""

    category: JobCategory
    it_specialty: ITSpecialty | None
    technologies: tuple[str, ...]
    matched_terms: tuple[str, ...]


_CATEGORY_TERMS: dict[JobCategory, tuple[str, ...]] = {
    JobCategory.IT: (
        "software engineer",
        "developer",
        "programmer",
        "data analyst",
        "data engineer",
        "cybersecurity",
        "devops",
        "qa engineer",
        "სისტემური ადმინისტრატორი",
        "პროგრამისტი",
        "დეველოპერი",
    ),
    JobCategory.SALES: (
        "sales",
        "sales manager",
        "sales representative",
        "preseller",
        "გაყიდვების",
    ),
    JobCategory.FINANCE: (
        "accountant",
        "accounting",
        "auditor",
        "banker",
        "finance",
        "ბუღალტერი",
        "ფინანსისტი",
    ),
    JobCategory.HEALTHCARE: (
        "doctor",
        "nurse",
        "physician",
        "medical representative",
        "ექიმი",
        "ექთანი",
    ),
    JobCategory.EDUCATION: (
        "teacher",
        "tutor",
        "lecturer",
        "instructor",
        "მასწავლებელი",
        "ლექტორი",
    ),
    JobCategory.ENGINEERING: (
        "engineer",
        "engineering",
        "ინჟინერი",
    ),
    JobCategory.MARKETING: (
        "marketing",
        "brand manager",
        "public relations",
        "მარკეტინგი",
    ),
    JobCategory.HOSPITALITY: (
        "hotel receptionist",
        "waiter",
        "waitress",
        "chef",
        "cook",
        "ბარმენი",
        "მიმტანი",
    ),
    JobCategory.OPERATIONS: (
        "warehouse",
        "logistics",
        "dispatcher",
        "driver",
        "operator",
        "მძღოლი",
        "ოპერატორი",
    ),
    JobCategory.ADMINISTRATION: (
        "administrator",
        "office manager",
        "receptionist",
        "ადმინისტრატორი",
    ),
}

_IT_SPECIALTY_TERMS: dict[ITSpecialty, tuple[str, ...]] = {
    ITSpecialty.SOFTWARE: (
        "software engineer",
        "software developer",
        "frontend developer",
        "backend developer",
        "full stack developer",
        "programmer",
        "პროგრამისტი",
        "დეველოპერი",
    ),
    ITSpecialty.DATA: ("data analyst", "data engineer", "data scientist"),
    ITSpecialty.SECURITY: ("cybersecurity", "security engineer", "security analyst"),
    ITSpecialty.INFRASTRUCTURE: ("devops", "system administrator", "cloud engineer"),
    ITSpecialty.QUALITY: ("qa engineer", "quality assurance", "test automation"),
    ITSpecialty.PRODUCT: ("product manager", "product owner"),
    ITSpecialty.SUPPORT: ("it support", "technical support engineer"),
}

_TECHNOLOGIES = (
    "C++",
    "C#",
    "JavaScript",
    "TypeScript",
    "Python",
    "Java",
    "Kotlin",
    "Swift",
    "Go",
    "Rust",
    "SQL",
    "PostgreSQL",
    "MySQL",
    "React",
    "Angular",
    "Vue",
    "Django",
    "FastAPI",
    "Flask",
    "Node.js",
    "Docker",
    "Kubernetes",
    "AWS",
    "Azure",
    "GCP",
    "Linux",
)


def classify_vacancy(
    title: str, description: str = ""
) -> VacancyClassification:
    """Classify a title/description using conservative whole-token matches."""
    combined_text = f"{title} {description}"
    text = title_key(combined_text)
    technology_text = unicodedata.normalize("NFC", combined_text).casefold()
    category_matches = {
        category: _matches(text, terms)
        for category, terms in _CATEGORY_TERMS.items()
    }
    matched_categories = [
        category for category, terms in category_matches.items() if terms
    ]

    if not matched_categories:
        category = JobCategory.UNKNOWN
    elif JobCategory.IT in matched_categories:
        category = JobCategory.IT
    elif len(matched_categories) == 1:
        category = matched_categories[0]
    else:
        category = JobCategory.OTHER

    specialty_matches = {
        specialty: _matches(text, terms)
        for specialty, terms in _IT_SPECIALTY_TERMS.items()
    }
    it_specialty = next(
        (specialty for specialty, terms in specialty_matches.items() if terms),
        None,
    )
    technologies = tuple(
        technology
        for technology in _TECHNOLOGIES
        if _contains_technology(technology_text, technology)
    )
    matched_terms = tuple(
        term
        for terms in category_matches.values()
        for term in terms
    )
    return VacancyClassification(
        category=category,
        it_specialty=it_specialty,
        technologies=technologies,
        matched_terms=matched_terms,
    )


def _matches(text: str, terms: tuple[str, ...]) -> tuple[str, ...]:
    return tuple(term for term in terms if _contains_term(text, term))


def _contains_term(text: str, term: str) -> bool:
    escaped_term = re.escape(title_key(term))
    return re.search(rf"(?<!\w){escaped_term}(?!\w)", text) is not None


def _contains_technology(text: str, technology: str) -> bool:
    escaped_term = re.escape(unicodedata.normalize("NFC", technology).casefold())
    return re.search(rf"(?<!\w){escaped_term}(?!\w)", text) is not None
