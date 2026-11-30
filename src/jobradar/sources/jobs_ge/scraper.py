"""Browser scraper for the rendered Jobs.ge listing and vacancy pages."""

import re
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup, Tag

from jobradar.sources.jobs_ge.models import JobsGeVacancy

BASE_URL = "https://jobs.ge/ge/"
CATEGORIES = {
    "administration": ("1", "ადმინისტრაცია/მენეჯმენტი"),
    "finance": ("3", "ფინანსები/სტატისტიკა"),
    "sales": ("2", "გაყიდვები"),
    "marketing": ("4", "PR/მარკეტინგი"),
    "technical": ("18", "ზოგადი ტექნიკური პერსონალი"),
    "logistics": ("5", "ლოგისტიკა/ტრანსპორტი/დისტრიბუცია"),
    "construction": ("11", "მშენებლობა/რემონტი"),
    "cleaning": ("16", "დასუფთავება"),
    "security": ("17", "დაცვა/უსაფრთხოება"),
    "it": ("6", "IT/პროგრამირება"),
    "media": ("13", "მედია/გამომცემლობა"),
    "education": ("12", "განათლება"),
    "legal": ("7", "სამართალი"),
    "healthcare": ("8", "მედიცინა/ფარმაცია"),
    "fashion": ("14", "სილამაზე/მოდა"),
    "food": ("10", "კვება"),
    "other": ("9", "სხვა"),
}
_CATEGORY_BY_ID = {identifier: label for identifier, label in CATEGORIES.values()}


def parse_listing_page(html: str, page_url: str = BASE_URL) -> list[JobsGeVacancy]:
    """Extract vacancy rows using the site's observed id/view link pattern."""
    soup = BeautifulSoup(html, "html.parser")
    vacancies: list[JobsGeVacancy] = []
    seen: set[str] = set()
    for anchor in soup.find_all("a", href=True):
        href = anchor.get("href")
        if not isinstance(href, str):
            continue
        url = urljoin(page_url, href)
        parts = urlsplit(url)
        query = parse_qs(parts.query)
        ids = query.get("id", [])
        if (
            parts.hostname not in {"jobs.ge", "www.jobs.ge"}
            or query.get("view") != ["jobs"]
            or len(ids) != 1
        ):
            continue
        external_id = ids[0].strip()
        title = _clean(anchor.get_text(" ", strip=True))
        if not external_id or not title or external_id in seen:
            continue
        row = anchor.find_parent("tr")
        cells = (
            row.find_all(["td", "th"], recursive=False) if isinstance(row, Tag) else []
        )
        cell_text = [_clean(cell.get_text(" ", strip=True)) for cell in cells]
        company_anchor = next(
            (
                link
                for cell in cells
                for link in cell.find_all("a", href=True)
                if link is not anchor
                and link.get_text(" ", strip=True)
                and parse_qs(urlsplit(str(link["href"])).query).get("view") != ["jobs"]
            ),
            None,
        )
        company = (
            _clean(company_anchor.get_text(" ", strip=True)) if company_anchor else None
        )
        company_url = (
            urljoin(page_url, str(company_anchor["href"])) if company_anchor else None
        )
        # Rendered listing tables expose title, employer, published date, and deadline.
        # Dates are taken from their observed order only when the row has those cells.
        dates = [text for text in cell_text if _looks_like_date(text)]
        seen.add(external_id)
        vacancies.append(
            JobsGeVacancy(
                external_id=external_id,
                title=title,
                company_name=company,
                company_url=company_url,
                vacancy_url=url,
                category=_CATEGORY_BY_ID.get(
                    parse_qs(urlsplit(page_url).query).get("cid", [""])[0]
                ),
                publication_date=dates[0] if dates else None,
                application_deadline=dates[1] if len(dates) > 1 else None,
            )
        )
    return vacancies


def parse_detail_page(
    html: str, listing: JobsGeVacancy, page_url: str
) -> JobsGeVacancy:
    """Extract detail text from visible labelled sections without guessing fields."""
    soup = BeautifulSoup(html, "html.parser")
    body = soup.body.get_text("\n", strip=True) if soup.body else ""
    lines = [_clean(line) for line in body.splitlines() if _clean(line)]
    start = next(
        (
            i + 1
            for i, line in enumerate(lines)
            if line.startswith(("გამოქვეყნდა:", "Published:"))
        ),
        None,
    )
    if start is None:
        content_lines: list[str] = []
    else:
        content_lines = []
        for line in lines[start:]:
            if line.startswith(("⬅︎", "©", "ყველა ვაკანსია ერთ გვერდზე")):
                break
            content_lines.append(line)
    content = "\n".join(content_lines).strip() or None
    requirements = _extract_section(
        content_lines,
        ("საკვალიფიკაციო მოთხოვნები", "Requirements", "Requirements:"),
    )
    responsibilities = _extract_section(
        content_lines,
        ("მოვალეობები", "პასუხისმგებლობები", "Responsibilities", "Responsibilities:"),
    )
    salary = _extract_inline(content_lines, ("ანაზღაურება:", "ხელფასი:", "Salary:"))
    employment_type = _extract_inline(
        content_lines,
        ("სამუშაო გრაფიკი:", "დასაქმების ტიპი:", "Employment type:"),
    )
    apply_start = next(
        (
            index
            for index, line in enumerate(content_lines)
            if "დაინტერესებულ" in line.casefold()
            or line.casefold().startswith(("how to apply", "განაცხადის მიღება"))
        ),
        None,
    )
    application = (
        "\n".join(content_lines[apply_start:]).strip()
        if apply_start is not None
        else None
    )
    location = _extract_inline(content_lines, ("ადგილმდებარეობა:", "Location:"))
    category = _extract_inline(content_lines, ("კატეგორია:", "Category:"))
    return listing.model_copy(
        update={
            "vacancy_url": page_url,
            "location": location,
            "category": category or listing.category,
            "description": content,
            "requirements": requirements,
            "responsibilities": responsibilities,
            "salary": salary,
            "employment_type": employment_type,
            "application_information": application,
        }
    )


def listing_page_url(page: int, *, category: str | None = None) -> str:
    """Build a listing URL for the site's observed page query parameter."""
    if page < 1:
        raise ValueError("page must be positive")
    params = {"page": str(page), "q": "", "cid": "", "lid": "", "jid": ""}
    if category:
        folded = category.casefold()
        selected = next(
            (
                (identifier, label)
                for name, (identifier, label) in CATEGORIES.items()
                if folded in {name.casefold(), label.casefold(), identifier}
            ),
            None,
        )
        if selected is None:
            raise ValueError(
                f"Unknown Jobs.ge category {category!r}; use one of "
                f"{', '.join(CATEGORIES)}."
            )
        params["cid"] = selected[0]
    parts = urlsplit(BASE_URL)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(params), ""))


def _clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _looks_like_date(value: str) -> bool:
    return bool(
        re.search(
            r"\b\d{1,2}\s+[\wა-ჰ]+\b|\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b",
            value,
            re.IGNORECASE,
        )
    )


def _extract_section(lines: list[str], headings: tuple[str, ...]) -> str | None:
    normalized_headings = tuple(
        heading.rstrip(":：").casefold() for heading in headings
    )
    for index, line in enumerate(lines):
        folded = line.casefold()
        matching = next(
            (heading for heading in normalized_headings if folded.startswith(heading)),
            None,
        )
        if matching is not None:
            first = line[len(matching) :].lstrip(":： ")
            end = next(
                (
                    position
                    for position in range(index + 1, len(lines))
                    if lines[position].endswith((":", "："))
                ),
                len(lines),
            )
            section = [first] if first else []
            section.extend(lines[index + 1 : end])
            return "\n".join(section).strip() or None
    return None


def _extract_inline(lines: list[str], labels: tuple[str, ...]) -> str | None:
    for line in lines:
        folded = line.casefold()
        for label in labels:
            position = folded.find(label.casefold())
            if position >= 0:
                value = line[position + len(label) :].strip()
                return value or None
    return None
